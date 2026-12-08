import 'dart:async';

import 'package:dio/dio.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../models/parking_session.dart';
import '../models/user.dart';
import '../models/vehicle.dart';

const _baseUrl = 'http://192.168.1.34:4000/api/v1';
const _keyAccess = 'accessToken';
const _keyRefresh = 'refreshToken';

class AuthResponse {
  final String accessToken;
  final String refreshToken;

  const AuthResponse({required this.accessToken, required this.refreshToken});

  factory AuthResponse.fromJson(Map<String, dynamic> json) {
    return AuthResponse(
      accessToken: json['accessToken'] as String,
      refreshToken: json['refreshToken'] as String,
    );
  }
}

class ApiException implements Exception {
  final String message;
  final int? statusCode;

  const ApiException(this.message, {this.statusCode});

  @override
  // Show just the message when there's no HTTP status code (e.g. timeout)
  String toString() => statusCode != null ? '$message (HTTP $statusCode)' : message;
}

class ApiClient {
  late final Dio _dio;
  final SharedPreferences _prefs;

  /// Tracks whether we are currently refreshing to avoid infinite loops.
  bool _isRefreshing = false;
  final _refreshQueue = <Completer<void>>[];

  ApiClient(this._prefs) {
    _dio = Dio(BaseOptions(
      baseUrl: _baseUrl,
      connectTimeout: const Duration(seconds: 10),
      receiveTimeout: const Duration(seconds: 15),
      contentType: 'application/json',
    ));

    _dio.interceptors.add(InterceptorsWrapper(
      onRequest: _onRequest,
      onError: _onError,
    ));
  }

  // ─── Token helpers ──────────────────────────────────────────────────────────

  String? get accessToken => _prefs.getString(_keyAccess);
  String? get refreshToken => _prefs.getString(_keyRefresh);

  Future<void> saveTokens(String access, String refresh) async {
    await _prefs.setString(_keyAccess, access);
    await _prefs.setString(_keyRefresh, refresh);
  }

  Future<void> clearTokens() async {
    await _prefs.remove(_keyAccess);
    await _prefs.remove(_keyRefresh);
  }

  bool get isLoggedIn => accessToken != null;

  // ─── Interceptors ───────────────────────────────────────────────────────────

  void _onRequest(
    RequestOptions options,
    RequestInterceptorHandler handler,
  ) {
    final token = accessToken;
    if (token != null) {
      options.headers['Authorization'] = 'Bearer $token';
    }
    handler.next(options);
  }

  Future<void> _onError(
    DioException error,
    ErrorInterceptorHandler handler,
  ) async {
    if (error.response?.statusCode != 401) {
      handler.next(error);
      return;
    }

    final refresh = refreshToken;
    if (refresh == null) {
      handler.next(error);
      return;
    }

    // If already refreshing, queue this retry.
    if (_isRefreshing) {
      final completer = Completer<void>();
      _refreshQueue.add(completer);
      await completer.future;
      handler.resolve(
        await _dio.fetch(error.requestOptions),
      );
      return;
    }

    _isRefreshing = true;

    try {
      final resp = await Dio().post(
        '$_baseUrl/auth/refresh',
        data: {'refreshToken': refresh},
      );
      final newAccess = resp.data['accessToken'] as String;
      await _prefs.setString(_keyAccess, newAccess);

      // Drain queue.
      for (final c in _refreshQueue) {
        c.complete();
      }
      _refreshQueue.clear();

      // Retry original request.
      error.requestOptions.headers['Authorization'] = 'Bearer $newAccess';
      handler.resolve(await _dio.fetch(error.requestOptions));
    } catch (_) {
      await clearTokens();
      for (final c in _refreshQueue) {
        c.completeError(error);
      }
      _refreshQueue.clear();
      handler.next(error);
    } finally {
      _isRefreshing = false;
    }
  }

  // ─── Helpers ────────────────────────────────────────────────────────────────

  T _parse<T>(
    Response response,
    T Function(Map<String, dynamic>) fromJson,
  ) {
    final data = response.data;
    if (data is Map<String, dynamic>) return fromJson(data);
    throw const ApiException('Unexpected response shape');
  }

  List<T> _parseList<T>(
    Response response,
    T Function(Map<String, dynamic>) fromJson,
  ) {
    final data = response.data;
    if (data is List) {
      return data
          .whereType<Map<String, dynamic>>()
          .map(fromJson)
          .toList();
    }
    // Backend may wrap list in a key like { sessions: [...] }
    if (data is Map<String, dynamic>) {
      final first = data.values.firstWhere(
        (v) => v is List,
        orElse: () => [],
      );
      return (first as List)
          .whereType<Map<String, dynamic>>()
          .map(fromJson)
          .toList();
    }
    return [];
  }

  ApiException _wrap(Object e) {
    if (e is DioException) {
      // ── Network-level errors (no server / timeout) ──────────────────────────
      const connectivityErrors = {
        DioExceptionType.connectionTimeout,
        DioExceptionType.sendTimeout,
        DioExceptionType.receiveTimeout,
        DioExceptionType.connectionError,
      };
      if (connectivityErrors.contains(e.type)) {
        return const ApiException(
          'Cannot reach server. Make sure the backend is running and your '
          'device is on the same Wi-Fi network.',
        );
      }

      // ── HTTP error response ─────────────────────────────────────────────────
      final statusCode = e.response?.statusCode;
      final data = e.response?.data;

      // Try to read the backend's own error message from the JSON body.
      // Backend typically returns { message: '...', error: '...' }.
      final backendMsg = data is Map
          ? (data['message'] ?? data['error'] ?? data['msg'])?.toString()
          : null;

      // Fall back to a friendly, status-code-based message instead of Dio's
      // verbose technical description (e.message).
      final msg = backendMsg ?? _friendlyStatus(statusCode);
      return ApiException(msg, statusCode: statusCode);
    }

    return ApiException(e.toString());
  }

  /// Returns a short, user-readable message for common HTTP status codes.
  static String _friendlyStatus(int? code) {
    switch (code) {
      case 400:
        return 'Invalid request. Please check your input.';
      case 401:
        return 'Invalid email or password.';
      case 403:
        return 'Access denied.';
      case 404:
        return 'Not found.';
      case 409:
        return 'A conflict occurred — the record may already exist.';
      case 422:
        return 'Invalid data provided.';
      case 429:
        return 'Too many requests. Please wait and try again.';
      case 500:
      case 502:
      case 503:
        return 'Server error. Please try again later.';
      default:
        return 'An unexpected error occurred.';
    }
  }

  // ─── Auth ───────────────────────────────────────────────────────────────────

  Future<AuthResponse> register({
    required String name,
    required String email,
    required String password,
    String? phone,
  }) async {
    try {
      final resp = await _dio.post('/auth/register', data: {
        'name': name,
        'email': email,
        'password': password,
        if (phone != null && phone.isNotEmpty) 'phone_number': phone,
      });
      final auth = _parse(resp, AuthResponse.fromJson);
      await saveTokens(auth.accessToken, auth.refreshToken);
      return auth;
    } catch (e) {
      throw _wrap(e);
    }
  }

  Future<AuthResponse> login({
    required String email,
    required String password,
  }) async {
    try {
      final resp = await _dio.post('/auth/login', data: {
        'email': email,
        'password': password,
      });
      final auth = _parse(resp, AuthResponse.fromJson);
      await saveTokens(auth.accessToken, auth.refreshToken);
      return auth;
    } catch (e) {
      throw _wrap(e);
    }
  }

  Future<void> logout() async {
    try {
      await _dio.post('/auth/logout');
    } catch (_) {
      // Best effort
    } finally {
      await clearTokens();
    }
  }

  // ─── User ───────────────────────────────────────────────────────────────────

  Future<User> getMe() async {
    try {
      final resp = await _dio.get('/users/me');
      final parsed = _parse(resp, User.fromJson);
      return parsed;
    } catch (e) {
      throw _wrap(e);
    }
  }

  Future<User> updateMe({required String name, String? phone}) async {
    try {
      final resp = await _dio.put('/users/me', data: {
        'name': name,
        if (phone != null) 'phone_number': phone,
      });
      final parsed = _parse(resp, User.fromJson);
      return parsed;
    } catch (e) {
      throw _wrap(e);
    }
  }

  // ─── Vehicles ───────────────────────────────────────────────────────────────

  Future<List<Vehicle>> getVehicles() async {
    try {
      final resp = await _dio.get('/vehicles');
      return _parseList(resp, Vehicle.fromJson);
    } catch (e) {
      throw _wrap(e);
    }
  }

  Future<Vehicle> addVehicle({
    required String licensePlate,
    required String vehicleType,
    String? make,
    String? model,
    String? color,
  }) async {
    try {
      final resp = await _dio.post('/vehicles', data: {
        'license_plate': licensePlate,
        'vehicle_type': vehicleType,
        if (make != null) 'make': make,
        if (model != null) 'model': model,
        if (color != null) 'color': color,
      });
      final parsed = _parse(resp, Vehicle.fromJson);
      return parsed;
    } catch (e) {
      throw _wrap(e);
    }
  }

  Future<void> deleteVehicle(int id) async {
    try {
      await _dio.delete('/vehicles/$id');
    } catch (e) {
      throw _wrap(e);
    }
  }

  // ─── Sessions ───────────────────────────────────────────────────────────────

  Future<ParkingSession?> getActiveSession() async {
    try {
      final resp = await _dio.get('/sessions/active');
      // Backend returns array; take first item for this user.
      final list = _parseList(resp, ParkingSession.fromJson);
      return list.isEmpty ? null : list.first;
    } catch (e) {
      throw _wrap(e);
    }
  }

  Future<List<ParkingSession>> getSessionHistory() async {
    try {
      final resp = await _dio.get('/sessions');
      return _parseList(resp, ParkingSession.fromJson);
    } catch (e) {
      throw _wrap(e);
    }
  }

  Future<ParkingSession> confirmExit(int sessionId, int exitGateId) async {
    try {
      final resp = await _dio.post(
        '/sessions/$sessionId/confirm-exit',
        data: {'exitGateId': exitGateId},
      );
      final parsed = _parse(resp, ParkingSession.fromJson);
      return parsed;
    } catch (e) {
      throw _wrap(e);
    }
  }

  Future<ParkingSession> confirmParked(int sessionId) async {
    try {
      final resp = await _dio.post('/sessions/$sessionId/confirm-entry');
      final parsed = _parse(resp, ParkingSession.fromJson);
      return parsed;
    } catch (e) {
      throw _wrap(e);
    }
  }

  // ─── Allocations ────────────────────────────────────────────────────────────

  Future<ParkingSession> allocate({
    required String licensePlate,
    int? entryGateId,
    String? qrCode,
  }) async {
    try {
      final resp = await _dio.post('/allocations', data: {
        'licensePlate': licensePlate,
        if (entryGateId != null) 'entryGateId': entryGateId,
        if (qrCode != null) 'qrCode': qrCode,
      });
      if (resp.data is Map && resp.data['success'] == false) {
        throw ApiException(resp.data['reason']?.toString() ?? 'Allocation failed');
      }
      final parsed = _parse(resp, ParkingSession.fromJson);
      return parsed;
    } catch (e) {
      throw _wrap(e);
    }
  }

  Future<PlateDetection> scanEntry({required int gateId, String? forcePlate}) async {
    try {
      final resp = await _dio.post('/gates/$gateId/scan-entry', data: {
        if (forcePlate != null) 'forcePlate': forcePlate,
      });
      final parsed = _parse(resp, PlateDetection.fromJson);
      return parsed;
    } catch (e) {
      throw _wrap(e);
    }
  }

  Future<ParkingSession> confirmEntry({
    required int gateId,
    required String licensePlate,
  }) async {
    try {
      final resp = await _dio.post('/gates/$gateId/confirm-entry', data: {
        'licensePlate': licensePlate,
      });
      if (resp.data is Map && resp.data['success'] == false) {
        throw ApiException(resp.data['reason']?.toString() ?? 'Allocation failed');
      }
      final parsed = _parse(resp, ParkingSession.fromJson);
      return parsed;
    } catch (e) {
      throw _wrap(e);
    }
  }

  Future<ParkingSession> scanExit({required int gateId, int? sessionId}) async {
    try {
      final resp = await _dio.post('/gates/$gateId/scan-exit', data: {
        if (sessionId != null) 'sessionId': sessionId,
      });
      final parsed = _parse(resp, ParkingSession.fromJson);
      return parsed;
    } catch (e) {
      throw _wrap(e);
    }
  }

  Future<GateDetails> getGate(int gateId) async {
    try {
      final resp = await _dio.get('/gates/$gateId');
      return _parse(resp, GateDetails.fromJson);
    } catch (e) {
      throw _wrap(e);
    }
  }

  Future<Map<String, dynamic>> getSessionNavigation(int sessionId) async {
    try {
      final resp = await _dio.get('/allocations/$sessionId/navigation');
      return (resp.data is Map ? resp.data['data'] ?? resp.data : <String, dynamic>{}) as Map<String, dynamic>;
    } catch (e) {
      throw _wrap(e);
    }
  }
}

class GateFacilityInfo {
  final int facilityId;
  final String name;
  final String address;
  final String? city;
  final String? state;
  final double hourlyRate;
  final String currency;
  final int gracePeriodMinutes;
  final double minimumFee;
  final bool isActive;

  const GateFacilityInfo({
    required this.facilityId,
    required this.name,
    required this.address,
    this.city,
    this.state,
    required this.hourlyRate,
    required this.currency,
    required this.gracePeriodMinutes,
    required this.minimumFee,
    required this.isActive,
  });

  factory GateFacilityInfo.fromJson(Map<String, dynamic> json) {
    return GateFacilityInfo(
      facilityId: json['facility_id'] as int? ?? 0,
      name: (json['name'] ?? 'Parking Facility').toString(),
      address: (json['address'] ?? '').toString(),
      city: json['city']?.toString(),
      state: json['state']?.toString(),
      hourlyRate: double.tryParse((json['hourly_rate'] ?? '0').toString()) ?? 0.0,
      currency: (json['currency'] ?? 'INR').toString(),
      gracePeriodMinutes: json['grace_period_minutes'] as int? ?? 0,
      minimumFee: double.tryParse((json['minimum_fee'] ?? '0').toString()) ?? 0.0,
      isActive: json['is_active'] as bool? ?? true,
    );
  }
}

class GateDetails {
  final int gateId;
  final int facilityId;
  final String name;
  final String gateType;
  final String qrCode;
  final String? locationDescription;
  final String status;
  final int availableSlots;
  final GateFacilityInfo? facility;

  const GateDetails({
    required this.gateId,
    required this.facilityId,
    required this.name,
    required this.gateType,
    required this.qrCode,
    this.locationDescription,
    required this.status,
    required this.availableSlots,
    this.facility,
  });

  factory GateDetails.fromJson(Map<String, dynamic> json) {
    return GateDetails(
      gateId: json['gate_id'] as int? ?? 0,
      facilityId: json['facility_id'] as int? ?? 0,
      name: (json['name'] ?? 'Gate').toString(),
      gateType: (json['gate_type'] ?? 'ENTRY').toString(),
      qrCode: (json['qr_code'] ?? '').toString(),
      locationDescription: json['location_description']?.toString(),
      status: (json['status'] ?? 'ONLINE').toString(),
      availableSlots: json['available_slots'] as int? ?? 0,
      facility: json['facility'] != null ? GateFacilityInfo.fromJson(json['facility'] as Map<String, dynamic>) : null,
    );
  }
}

class PlateDetection {
  final String licensePlate;
  final double confidence;
  final int? gateId;

  const PlateDetection({
    required this.licensePlate,
    required this.confidence,
    this.gateId,
  });

  factory PlateDetection.fromJson(Map<String, dynamic> json) {
    return PlateDetection(
      licensePlate: (json['licensePlate'] ?? json['license_plate'] ?? '').toString(),
      confidence: double.tryParse((json['confidence'] ?? 0).toString()) ?? 0,
      gateId: json['gate_id'] is int ? json['gate_id'] as int : int.tryParse('${json['gate_id'] ?? ''}'),
    );
  }
}
