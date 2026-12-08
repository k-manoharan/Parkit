import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'models/parking_session.dart';
import 'models/vehicle.dart';
import 'services/api_client.dart';
import 'session_details_screen.dart';
import 'styles.dart';

class GateEntryConfirmSheet extends StatefulWidget {
  const GateEntryConfirmSheet({
    required this.gateDetails,
    required this.apiClient,
    this.initialVehiclePlate,
    super.key,
  });

  final GateDetails gateDetails;
  final ApiClient apiClient;
  final String? initialVehiclePlate;

  static Future<ParkingSession?> show(
    BuildContext context, {
    required GateDetails gateDetails,
    required ApiClient apiClient,
    String? initialVehiclePlate,
  }) {
    return showModalBottomSheet<ParkingSession>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => GateEntryConfirmSheet(
        gateDetails: gateDetails,
        apiClient: apiClient,
        initialVehiclePlate: initialVehiclePlate,
      ),
    );
  }

  @override
  State<GateEntryConfirmSheet> createState() => _GateEntryConfirmSheetState();
}

class _GateEntryConfirmSheetState extends State<GateEntryConfirmSheet> {
  List<Vehicle> _vehicles = [];
  Vehicle? _selectedVehicle;
  final _plateController = TextEditingController();
  bool _loadingVehicles = true;
  bool _submitting = false;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    _loadUserVehicles();
  }

  @override
  void dispose() {
    _plateController.dispose();
    super.dispose();
  }

  Future<void> _loadUserVehicles() async {
    try {
      final list = await widget.apiClient.getVehicles();
      if (!mounted) return;
      setState(() {
        _vehicles = list;
        _loadingVehicles = false;
        if (list.isNotEmpty) {
          if (widget.initialVehiclePlate != null && widget.initialVehiclePlate!.isNotEmpty) {
            _selectedVehicle = list.firstWhere(
              (v) => v.licensePlate.toUpperCase() == widget.initialVehiclePlate!.toUpperCase(),
              orElse: () => list.first,
            );
          } else {
            _selectedVehicle = list.first;
          }
          _plateController.text = _selectedVehicle!.licensePlate;
        } else if (widget.initialVehiclePlate != null) {
          _plateController.text = widget.initialVehiclePlate!;
        }
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loadingVehicles = false;
        if (widget.initialVehiclePlate != null) {
          _plateController.text = widget.initialVehiclePlate!;
        }
      });
    }
  }

  Future<void> _confirmEntry() async {
    final plate = (_selectedVehicle != null
            ? _selectedVehicle!.licensePlate
            : _plateController.text)
        .trim()
        .toUpperCase();

    if (plate.isEmpty) {
      setState(() => _errorMessage = 'Please enter or select a vehicle license plate');
      return;
    }

    setState(() {
      _submitting = true;
      _errorMessage = null;
    });

    try {
      HapticFeedback.mediumImpact();
      // Request real allocation / entry confirmation from backend
      final session = await widget.apiClient.confirmEntry(
        gateId: widget.gateDetails.gateId,
        licensePlate: plate,
      );

      if (!mounted) return;
      Navigator.of(context).pop(session);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _submitting = false;
        _errorMessage = e is ApiException ? e.message : e.toString();
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final gate = widget.gateDetails;
    final facility = gate.facility;
    final available = gate.availableSlots;

    return Container(
      decoration: const BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      padding: EdgeInsets.only(
        left: 24,
        right: 24,
        top: 20,
        bottom: MediaQuery.of(context).viewInsets.bottom + 28,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Drag handle
          Center(
            child: Container(
              width: 40,
              height: 4,
              decoration: BoxDecoration(
                color: AppColors.borderLight,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
          ),
          const SizedBox(height: 18),

          // Header
          Row(
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: AppColors.accent.withValues(alpha: 0.12),
                  shape: BoxShape.circle,
                ),
                child: const Icon(Icons.login_rounded, color: AppColors.accent, size: 24),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Confirm Gate Entry',
                      style: AppText.cardTitle.copyWith(fontSize: 19),
                    ),
                    Text(
                      'Live Gate & Facility Verification',
                      style: AppText.caption,
                    ),
                  ],
                ),
              ),
              IconButton(
                onPressed: () => Navigator.of(context).pop(),
                icon: const Icon(Icons.close_rounded, color: AppColors.secondaryText),
              ),
            ],
          ),
          const SizedBox(height: 20),

          // Gate & Facility Info Card
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: AppColors.background,
              borderRadius: BorderRadius.circular(AppSpacing.radiusMedium),
              border: Border.all(color: AppColors.borderLight),
            ),
            child: Column(
              children: [
                _infoRow(
                  icon: Icons.business_rounded,
                  label: 'Facility',
                  value: facility?.name ?? 'Main Facility',
                ),
                const Divider(height: 18, color: AppColors.borderLight),
                _infoRow(
                  icon: Icons.meeting_room_outlined,
                  label: 'Gate',
                  value: '${gate.name} (${gate.gateType})',
                ),
                if (facility?.address != null && facility!.address.isNotEmpty) ...[
                  const Divider(height: 18, color: AppColors.borderLight),
                  _infoRow(
                    icon: Icons.place_outlined,
                    label: 'Address',
                    value: facility.address,
                  ),
                ],
                const Divider(height: 18, color: AppColors.borderLight),
                _infoRow(
                  icon: Icons.local_parking_rounded,
                  label: 'Available Slots',
                  value: available > 0 ? '$available Slots Free' : 'Lot Full / High Occupancy',
                  valueColor: available > 0 ? AppColors.accent : AppColors.error,
                ),
                if (facility != null) ...[
                  const Divider(height: 18, color: AppColors.borderLight),
                  _infoRow(
                    icon: Icons.currency_rupee_rounded,
                    label: 'Tariff Rate',
                    value: '₹${facility.hourlyRate.toStringAsFixed(0)} / hr',
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 20),

          // Vehicle Selection
          Text('Select or Enter Vehicle', style: AppText.formLabel),
          const SizedBox(height: 8),

          if (_loadingVehicles)
            const Center(
              child: Padding(
                padding: EdgeInsets.symmetric(vertical: 12),
                child: SizedBox(
                  width: 24,
                  height: 24,
                  child: CircularProgressIndicator(strokeWidth: 2),
                ),
              ),
            )
          else if (_vehicles.isNotEmpty)
            DropdownButtonFormField<Vehicle>(
              value: _selectedVehicle,
              isExpanded: true,
              decoration: const InputDecoration(
                prefixIcon: Icon(Icons.directions_car_outlined),
              ),
              items: _vehicles.map((v) {
                return DropdownMenuItem<Vehicle>(
                  value: v,
                  child: Text(
                    '${v.licensePlate} (${v.vehicleType}${v.model != null ? ' - ${v.model}' : ''})',
                    style: const TextStyle(fontWeight: FontWeight.w600),
                  ),
                );
              }).toList(),
              onChanged: (v) {
                if (v != null) {
                  setState(() {
                    _selectedVehicle = v;
                    _plateController.text = v.licensePlate;
                  });
                }
              },
            )
          else
            TextFormField(
              controller: _plateController,
              textCapitalization: TextCapitalization.characters,
              decoration: const InputDecoration(
                prefixIcon: Icon(Icons.directions_car_outlined),
                hintText: 'e.g. TN07AB1234',
              ),
            ),

          if (_errorMessage != null) ...[
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(
                color: AppColors.error.withValues(alpha: 0.1),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Row(
                children: [
                  const Icon(Icons.error_outline, color: AppColors.error, size: 20),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      _errorMessage!,
                      style: const TextStyle(color: AppColors.error, fontSize: 13),
                    ),
                  ),
                ],
              ),
            ),
          ],

          const SizedBox(height: 24),

          // Submit button
          SizedBox(
            width: double.infinity,
            height: AppSpacing.buttonHeight,
            child: FilledButton.icon(
              onPressed: _submitting ? null : _confirmEntry,
              icon: _submitting
                  ? const SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: Colors.white,
                      ),
                    )
                  : const Icon(Icons.check_circle_outline_rounded),
              label: Text(
                _submitting ? 'Allocating Slot...' : 'Confirm Entry & Allocate Slot',
                style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _infoRow({
    required IconData icon,
    required String label,
    required String value,
    Color? valueColor,
  }) {
    return Row(
      children: [
        Icon(icon, size: 18, color: AppColors.secondaryText),
        const SizedBox(width: 10),
        Text(label, style: AppText.caption),
        const Spacer(),
        Flexible(
          child: Text(
            value,
            textAlign: TextAlign.end,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: 14,
              fontWeight: FontWeight.w700,
              color: valueColor ?? AppColors.ink,
            ),
          ),
        ),
      ],
    );
  }
}
