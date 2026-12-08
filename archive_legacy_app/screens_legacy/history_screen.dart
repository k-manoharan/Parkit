import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../models/parking_session.dart';
import '../providers/session_provider.dart';
import '../theme.dart';
import '../widgets/bottom_nav.dart';

class HistoryScreen extends ConsumerStatefulWidget {
  const HistoryScreen({super.key});

  @override
  ConsumerState<HistoryScreen> createState() => _HistoryScreenState();
}

class _HistoryScreenState extends ConsumerState<HistoryScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabs;
  final _searchCtrl = TextEditingController();
  String _query = '';

  @override
  void initState() {
    super.initState();
    _tabs = TabController(length: 3, vsync: this);
  }

  @override
  void dispose() {
    _tabs.dispose();
    _searchCtrl.dispose();
    super.dispose();
  }

  String _formatDuration(Duration d) {
    final h = d.inHours;
    final m = d.inMinutes.remainder(60);
    if (h > 0) return '${h}h ${m}m';
    return '${m}m';
  }

  @override
  Widget build(BuildContext context) {
    final historyAsync = ref.watch(sessionHistoryProvider);
    final activeAsync = ref.watch(activeSessionProvider);

    return Scaffold(
      backgroundColor: Pk.bg,
      bottomNavigationBar: const AppBottomNav(currentIndex: 1),
      appBar: AppBar(
        backgroundColor: Pk.bg,
        title: Text('Bookings', style: AppText.formLabel()),
        actions: [
          IconButton(
            onPressed: () => _showFilters(context),
            tooltip: 'Filter',
            icon: const Icon(Icons.tune_rounded),
          ),
        ],
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(106),
          child: Column(
            children: [
              // Search field
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 4, 20, 8),
                child: TextField(
                  controller: _searchCtrl,
                  onChanged: (v) => setState(() => _query = v.toLowerCase()),
                  style: const TextStyle(color: Pk.textPrimary, fontSize: 14),
                  decoration: InputDecoration(
                    hintText: 'Search facility, slot or date…',
                    hintStyle:
                        const TextStyle(color: Pk.textMuted, fontSize: 13),
                    prefixIcon: const Icon(Icons.search_rounded,
                        color: Pk.textSecondary, size: 20),
                    filled: true,
                    fillColor: Pk.surface,
                    contentPadding:
                        const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                    border: OutlineInputBorder(
                        borderRadius: Pk.rClay,
                        borderSide: const BorderSide(color: Pk.border)),
                    enabledBorder: OutlineInputBorder(
                        borderRadius: Pk.rClay,
                        borderSide: const BorderSide(color: Pk.border)),
                    focusedBorder: OutlineInputBorder(
                        borderRadius: Pk.rClay,
                        borderSide:
                            const BorderSide(color: Pk.primary, width: 1.5)),
                  ),
                ),
              ),
              // Tab bar
              TabBar(
                controller: _tabs,
                tabs: const [
                  Tab(text: 'Active'),
                  Tab(text: 'Upcoming'),
                  Tab(text: 'History'),
                ],
              ),
            ],
          ),
        ),
      ),
      body: TabBarView(
        controller: _tabs,
        children: [
          // ── Active tab ─────────────────────────────────────────────────────
          _buildActive(activeAsync),

          // ── Upcoming tab ────────────────────────────────────────────────────
          _buildUpcoming(),

          // ── History tab ─────────────────────────────────────────────────────
          _buildHistory(historyAsync),
        ],
      ),
    );
  }

  Widget _buildActive(AsyncValue<ParkingSession?> asyncSession) {
    return asyncSession.when(
      loading: () => const Center(
          child: CircularProgressIndicator(color: Pk.primary, strokeWidth: 2)),
      error: (e, _) => _empty('Unable to load session', Icons.error_outline),
      data: (session) {
        if (session == null ||
            session.status == SessionStatus.completed ||
            session.status == SessionStatus.cancelled) {
          return _empty('No active session', Icons.local_parking_rounded,
              subtitle: 'Scan an entry gate to begin parking.');
        }
        return RefreshIndicator(
          color: Pk.primary,
          onRefresh: () =>
              ref.read(activeSessionProvider.notifier).refresh(),
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              _SessionCard(
                session: session,
                formatDuration: _formatDuration,
                onTap: () => context.push('/active-session'),
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _buildUpcoming() {
    return _empty(
      'No upcoming bookings',
      Icons.event_available_rounded,
      subtitle: 'Advance reservations will appear here.',
    );
  }

  Widget _buildHistory(AsyncValue<List<ParkingSession>> asyncHistory) {
    return asyncHistory.when(
      loading: () => const Center(
          child: CircularProgressIndicator(color: Pk.primary, strokeWidth: 2)),
      error: (e, _) => _empty('Failed to load history', Icons.history_rounded),
      data: (sessions) {
        final filtered = _query.isEmpty
            ? sessions
            : sessions.where((s) {
                final f = s.facilityName ??
                    s.slot?.zone?.facility?.name ??
                    '';
                final slot = s.slot?.label ?? '';
                final date = s.entryTime != null
                    ? DateFormat('dd MMM yyyy').format(s.entryTime!.toLocal())
                    : '';
                return f.toLowerCase().contains(_query) ||
                    slot.toLowerCase().contains(_query) ||
                    date.toLowerCase().contains(_query);
              }).toList();

        if (filtered.isEmpty) {
          return _empty(
            _query.isEmpty ? 'No history yet' : 'No results for "$_query"',
            Icons.receipt_long_outlined,
            subtitle:
                _query.isEmpty ? 'Completed sessions appear here.' : null,
          );
        }

        return RefreshIndicator(
          color: Pk.primary,
          onRefresh: () => ref.refresh(sessionHistoryProvider.future),
          child: ListView.separated(
            padding: const EdgeInsets.all(16),
            itemCount: filtered.length,
            separatorBuilder: (_, __) => const SizedBox(height: 10),
            itemBuilder: (_, i) => _SessionCard(
              session: filtered[i],
              formatDuration: _formatDuration,
            ),
          ),
        );
      },
    );
  }

  Widget _empty(String title, IconData icon, {String? subtitle}) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(40),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              width: 68,
              height: 68,
              decoration: BoxDecoration(
                color: Pk.primary.withOpacity(0.08),
                borderRadius: Pk.rClay,
              ),
              child: Icon(icon, color: Pk.primary, size: 32),
            ),
            const SizedBox(height: 16),
            Text(title,
                style: AppText.cardTitle(),
                textAlign: TextAlign.center),
            if (subtitle != null) ...[
              const SizedBox(height: 6),
              Text(subtitle,
                  style: AppText.subtitle(),
                  textAlign: TextAlign.center),
            ],
          ],
        ),
      ),
    );
  }

  void _showFilters(BuildContext context) {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: Pk.surface,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (_) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Filter by status', style: AppText.sectionTitle()),
              const SizedBox(height: 16),
              for (final label in [
                'All sessions',
                'Completed',
                'Cancelled',
              ])
                ListTile(
                  leading: const Icon(Icons.filter_alt_outlined),
                  title: Text(label),
                  onTap: () => Navigator.pop(context),
                  shape: const RoundedRectangleBorder(
                      borderRadius: Pk.rClayMd),
                ),
              const SizedBox(height: 8),
            ],
          ),
        ),
      ),
    );
  }
}

// ─── Session list card ─────────────────────────────────────────────────────────

class _SessionCard extends StatelessWidget {
  final ParkingSession session;
  final String Function(Duration) formatDuration;
  final VoidCallback? onTap;

  const _SessionCard({
    required this.session,
    required this.formatDuration,
    this.onTap,
  });

  Color _statusColor(SessionStatus s) {
    switch (s) {
      case SessionStatus.active:
        return Pk.successLt;
      case SessionStatus.reserved:
        return Pk.primaryLt;
      case SessionStatus.detecting:
        return Pk.warning;
      case SessionStatus.completed:
        return Pk.textSecondary;
      case SessionStatus.cancelled:
        return Pk.dangerLt;
    }
  }

  @override
  Widget build(BuildContext context) {
    final facilityName =
        session.facilityName ?? session.slot?.zone?.facility?.name ?? 'Facility';
    final slotLabel = session.slot?.label ?? '—';
    final vehicle = session.vehicle?.licensePlate ?? '';
    final date = session.entryTime != null
        ? DateFormat('dd MMM yyyy').format(session.entryTime!.toLocal())
        : '—';
    final time = session.entryTime != null
        ? DateFormat('h:mm a').format(session.entryTime!.toLocal())
        : '';
    final statusColor = _statusColor(session.status);

    return Card(
      elevation: 0,
      shape: const RoundedRectangleBorder(borderRadius: Pk.rClay),
      child: InkWell(
        onTap: onTap,
        borderRadius: Pk.rClay,
        child: Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: Pk.surface,
            borderRadius: Pk.rClay,
            boxShadow: Pk.clayRaisedSm,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Flexible(
                    child: Text(facilityName,
                        style: AppText.formLabel(),
                        overflow: TextOverflow.ellipsis),
                  ),
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: statusColor.withOpacity(0.12),
                      borderRadius: Pk.rClaySm,
                    ),
                    child: Text(
                      session.status.label,
                      style: TextStyle(
                        color: statusColor,
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Text('Slot $slotLabel', style: AppText.cardTitle()),
              const SizedBox(height: 4),
              Text(
                [if (vehicle.isNotEmpty) vehicle, '$date at $time']
                    .join('  •  '),
                style: AppText.subtitle(),
              ),
              if (session.status == SessionStatus.completed ||
                  session.status == SessionStatus.cancelled) ...[
                const SizedBox(height: 12),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(formatDuration(session.duration),
                        style: AppText.caption()),
                    if ((session.parkingFee ?? 0) > 0)
                      Text(
                        '${session.currency ?? 'INR'} '
                        '${session.parkingFee!.toStringAsFixed(2)}',
                        style: AppText.formLabel(),
                      ),
                    if (onTap != null)
                      TextButton(
                        onPressed: onTap,
                        child: const Text('View'),
                      ),
                  ],
                ),
              ] else ...[
                const SizedBox(height: 12),
                if (onTap != null)
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton.icon(
                      onPressed: onTap,
                      icon: const Icon(Icons.arrow_forward_rounded, size: 16),
                      label: const Text('View session'),
                    ),
                  ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
