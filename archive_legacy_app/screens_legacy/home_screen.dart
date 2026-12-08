import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../models/parking_session.dart';
import '../providers/auth_provider.dart';
import '../providers/session_provider.dart';
import '../theme.dart';
import '../widgets/bottom_nav.dart';

class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final userAsync = ref.watch(authProvider);
    final sessionAsync = ref.watch(activeSessionProvider);
    final user = userAsync.value;
    final now = DateTime.now();

    return Scaffold(
      backgroundColor: Pk.bg,
      bottomNavigationBar: const AppBottomNav(currentIndex: 0),
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) {
            final maxW = constraints.maxWidth > 600
                ? 560.0
                : constraints.maxWidth - 48;
            return ListView(
              padding: const EdgeInsets.fromLTRB(22, 22, 22, 28),
              children: [
                // ── Brand mark row ──────────────────────────────────────────
                Center(
                  child: ConstrainedBox(
                    constraints: BoxConstraints(maxWidth: maxW + 48),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const _BrandMark(),
                        Stack(
                          children: [
                            IconButton(
                              onPressed: () {},
                              tooltip: 'Notifications',
                              icon: const Icon(
                                Icons.notifications_none_rounded,
                                color: Pk.textSecondary,
                                size: 26,
                              ),
                            ),
                            // Notification badge
                            Positioned(
                              right: 8,
                              top: 6,
                              child: Container(
                                padding: const EdgeInsets.all(3),
                                decoration: const BoxDecoration(
                                  color: Colors.redAccent,
                                  shape: BoxShape.circle,
                                ),
                                child: const Text(
                                  '3',
                                  style: TextStyle(
                                    color: Colors.white,
                                    fontSize: 9,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 24),

                // ── Greeting ─────────────────────────────────────────────────
                Center(
                  child: ConstrainedBox(
                    constraints: BoxConstraints(maxWidth: maxW + 48),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Welcome, ${user?.name.split(' ').first ?? 'there'}',
                          style: AppText.welcTitle(),
                        ),
                        const SizedBox(height: 5),
                        Text(
                          '${DateFormat('EEEE, d MMMM yyyy').format(now)}  •  '
                          '${DateFormat('h:mm a').format(now)}',
                          style: AppText.subtitle(),
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 24),

                // ── Session card ─────────────────────────────────────────────
                Center(
                  child: ConstrainedBox(
                    constraints: BoxConstraints(maxWidth: maxW + 48),
                    child: sessionAsync.when(
                      loading: () => const _LoadingCard(),
                      error: (e, _) => _ErrorCard(message: e.toString()),
                      data: (session) {
                        if (session == null ||
                            session.status == SessionStatus.completed ||
                            session.status == SessionStatus.cancelled) {
                          return const _NoParkingCard();
                        }
                        return _ActiveCard(session: session);
                      },
                    ),
                  ),
                ),
                const SizedBox(height: 28),

                // ── Quick actions ─────────────────────────────────────────────
                Center(
                  child: ConstrainedBox(
                    constraints: BoxConstraints(maxWidth: maxW + 48),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Quick actions', style: AppText.cardTitle()),
                        const SizedBox(height: 14),
                        LayoutBuilder(
                          builder: (ctx, box) {
                            final w = (box.maxWidth - 24) / 3;
                            return Row(
                              children: [
                                _Action(
                                  width: w,
                                  icon: Icons.qr_code_scanner_rounded,
                                  label: 'Scan QR',
                                  onTap: () => context.push('/scan-gate'),
                                ),
                                const SizedBox(width: 12),
                                _Action(
                                  width: w,
                                  icon: Icons.garage_outlined,
                                  label: 'My Vehicles',
                                  onTap: () => context.push('/vehicles'),
                                ),
                                const SizedBox(width: 12),
                                _Action(
                                  width: w,
                                  icon: Icons.history_rounded,
                                  label: 'History',
                                  onTap: () => context.go('/history'),
                                ),
                              ],
                            );
                          },
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}

// ─── Brand mark ───────────────────────────────────────────────────────────────

class _BrandMark extends StatelessWidget {
  const _BrandMark();

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        ClipRRect(
          borderRadius: Pk.rClayMd,
          child: Image.asset(
            'assets/images/parkit_logo.png',
            width: 44,
            height: 44,
            fit: BoxFit.cover,
            errorBuilder: (_, __, ___) => Container(
              width: 44,
              height: 44,
              decoration: const BoxDecoration(
                color: Pk.primary,
                borderRadius: Pk.rClayMd,
              ),
              child: const Icon(Icons.local_parking_rounded,
                  color: Colors.white, size: 26),
            ),
          ),
        ),
        const SizedBox(width: 10),
        Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'ParkIt',
              style: AppText.button().copyWith(
                color: Pk.textPrimary,
                fontSize: 22,
                fontWeight: FontWeight.w900,
              ),
            ),
            Text(
              'SMART PARKING',
              style: AppText.uppercaseLabel()
                  .copyWith(color: Pk.textSecondary, fontSize: 9, letterSpacing: 1.5),
            ),
          ],
        ),
      ],
    );
  }
}

// ─── Loading card ──────────────────────────────────────────────────────────────

class _LoadingCard extends StatelessWidget {
  const _LoadingCard();

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 100,
      decoration: BoxDecoration(
        color: Pk.surface,
        borderRadius: Pk.rClay,
        boxShadow: Pk.clayRaisedSm,
      ),
      child: const Center(
        child: CircularProgressIndicator(color: Pk.primary, strokeWidth: 2),
      ),
    );
  }
}

// ─── Error card ───────────────────────────────────────────────────────────────

class _ErrorCard extends StatelessWidget {
  final String message;
  const _ErrorCard({required this.message});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Pk.surface,
        borderRadius: Pk.rClay,
        boxShadow: Pk.clayRaisedSm,
        border: Border.all(color: Pk.danger.withOpacity(0.3)),
      ),
      child: Row(
        children: [
          const Icon(Icons.error_outline_rounded,
              color: Pk.dangerLt, size: 20),
          const SizedBox(width: 10),
          Expanded(
            child: Text(message,
                style: const TextStyle(color: Pk.dangerLt, fontSize: 13)),
          ),
        ],
      ),
    );
  }
}

// ─── No parking card (matches Parkit_frontend style) ─────────────────────────

class _NoParkingCard extends StatelessWidget {
  const _NoParkingCard();

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Pk.surface,
        borderRadius: Pk.rClay,
        boxShadow: Pk.clayRaised,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text('PARKING STATUS', style: AppText.uppercaseLabel()),
              Text('NO SESSION',
                  style: AppText.formLabel()
                      .copyWith(color: Pk.textSecondary, fontSize: 12)),
            ],
          ),
          const SizedBox(height: 16),
          Text('Start parking', style: AppText.cardTitle()),
          const SizedBox(height: 6),
          Text('Scan an entry gate QR code to begin your session.',
              style: AppText.subtitle()),
          const SizedBox(height: 18),
          SizedBox(
            width: double.infinity,
            child: FilledButton.icon(
              key: const Key('scan_gate_button'),
              onPressed: () => context.push('/scan-gate'),
              icon: const Icon(Icons.qr_code_scanner_rounded, size: 18),
              label: const Text('Scan Entry Gate'),
            ),
          ),
        ],
      ),
    );
  }
}

// ─── Active parking card (dark card — matches Parkit_frontend) ────────────────

class _ActiveCard extends StatelessWidget {
  final ParkingSession session;
  const _ActiveCard({required this.session});

  @override
  Widget build(BuildContext context) {
    final slot = session.slot;
    final vehicle = session.vehicle;
    final facilityName =
        session.facilityName ?? slot?.zone?.facility?.name ?? 'Parking Facility';
    final slotLabel = slot?.label ?? '—';
    final zoneName = slot?.zone?.name ?? '';
    final isActive = session.status == SessionStatus.active;

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Pk.cardDark,
        borderRadius: Pk.rClay,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text('ACTIVE PARKING SESSION', style: AppText.uppercaseLabel()),
              Text(
                isActive ? 'PARKED' : 'RESERVED',
                style: TextStyle(
                  color: isActive ? Pk.accent : Pk.primaryLt,
                  fontWeight: FontWeight.w700,
                  fontSize: 12,
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Text(slotLabel, style: AppText.slotNumber()),
          Text(
            [if (zoneName.isNotEmpty) zoneName, if (vehicle != null) vehicle.licensePlate]
                .join('  •  '),
            style: AppText.metricLabel(),
          ),
          const SizedBox(height: 6),
          Text(
            facilityName,
            style: const TextStyle(
                color: Colors.white70, fontSize: 12),
          ),
          const SizedBox(height: 16),
          SizedBox(
            width: double.infinity,
            child: OutlinedButton(
              onPressed: () => context.push('/active-session'),
              style: OutlinedButton.styleFrom(
                foregroundColor: Colors.white,
                side: const BorderSide(color: Colors.white38),
                shape: const RoundedRectangleBorder(borderRadius: Pk.rClayMd),
              ),
              child: const Text('View session'),
            ),
          ),
        ],
      ),
    );
  }
}

// ─── Quick action tile (white card — matches Parkit_frontend) ─────────────────

class _Action extends StatelessWidget {
  final double width;
  final IconData icon;
  final String label;
  final VoidCallback? onTap;

  const _Action({
    required this.width,
    required this.icon,
    required this.label,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: width,
      child: InkWell(
        onTap: onTap,
        borderRadius: Pk.rClay,
        child: Ink(
          padding: const EdgeInsets.symmetric(vertical: 18),
          decoration: BoxDecoration(
            color: Pk.surface,
            borderRadius: Pk.rClay,
            boxShadow: Pk.clayRaisedSm,
          ),
          child: Column(
            children: [
              Icon(icon, color: Pk.primary, size: 26),
              const SizedBox(height: 8),
              Text(
                label,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  color: Pk.textPrimary,
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
