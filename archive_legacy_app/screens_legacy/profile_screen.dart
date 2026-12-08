import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../providers/auth_provider.dart';
import '../providers/session_provider.dart';
import '../theme.dart';
import '../widgets/bottom_nav.dart';
import '../widgets/gradient_button.dart';

class ProfileScreen extends ConsumerStatefulWidget {
  const ProfileScreen({super.key});

  @override
  ConsumerState<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends ConsumerState<ProfileScreen> {
  late final TextEditingController _name;
  late final TextEditingController _phone;
  bool _saving = false;
  bool _seeded = false;

  // Local notification preference toggles (UI-only)
  bool _parkingAlerts = true;
  bool _bookingAlerts = true;
  bool _paymentAlerts = true;
  bool _promotions = false;

  @override
  void initState() {
    super.initState();
    _name = TextEditingController();
    _phone = TextEditingController();
  }

  @override
  void dispose() {
    _name.dispose();
    _phone.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(authProvider).value;
    final historyAsync = ref.watch(sessionHistoryProvider);

    if (user != null && !_seeded) {
      _name.text = user.name;
      _phone.text = user.phoneNumber ?? '';
      _seeded = true;
    }

    final sessionCount = historyAsync.value?.length ?? 0;
    final totalMinutes = historyAsync.value
            ?.fold<int>(0, (sum, s) => sum + s.duration.inMinutes) ??
        0;
    final totalHours = totalMinutes ~/ 60;
    final totalFee = historyAsync.value
            ?.fold<double>(0, (sum, s) => sum + (s.parkingFee ?? 0)) ??
        0.0;

    return Scaffold(
      backgroundColor: Pk.bg,
      bottomNavigationBar: const AppBottomNav(currentIndex: 2),
      appBar: AppBar(
        backgroundColor: Pk.bg,
        title: Text('My Profile', style: AppText.formLabel()),
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(color: Pk.border, height: 1),
        ),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(22, 18, 22, 32),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // ── Profile header card (dark) ──────────────────────────────────
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: Pk.cardDark,
                borderRadius: Pk.rClay,
              ),
              child: Row(
                children: [
                  const CircleAvatar(
                    radius: 36,
                    backgroundColor: Color(0xFF1E4A40),
                    child: Icon(Icons.person_rounded,
                        size: 40, color: Colors.white70),
                  ),
                  const SizedBox(width: 16),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          user?.name ?? 'User',
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 20,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          user?.email ?? '',
                          style: const TextStyle(
                              color: Colors.white60, fontSize: 13),
                        ),
                        const SizedBox(height: 8),
                        Row(
                          children: [
                            Text('Gold Member',
                                style: TextStyle(
                                    color: Pk.accent,
                                    fontWeight: FontWeight.w700,
                                    fontSize: 13)),
                            const SizedBox(width: 8),
                            Container(
                              width: 4,
                              height: 4,
                              decoration: BoxDecoration(
                                  color: Pk.accent, shape: BoxShape.circle),
                            ),
                            const SizedBox(width: 8),
                            const Text('Active',
                                style: TextStyle(
                                    color: Colors.white60, fontSize: 12)),
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 24),

            // ── Parking statistics ──────────────────────────────────────────
            Text('Parking statistics', style: AppText.cardTitle()),
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                color: Pk.surface,
                borderRadius: Pk.rClay,
                boxShadow: Pk.clayRaisedSm,
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceAround,
                children: [
                  _Stat('$sessionCount', 'Sessions'),
                  _divider(),
                  _Stat('${totalHours}h', 'Hours parked'),
                  _divider(),
                  _Stat(
                    totalFee > 0
                        ? '₹${totalFee.toStringAsFixed(0)}'
                        : '—',
                    'Total spent',
                  ),
                ],
              ),
            ),
            const SizedBox(height: 24),

            // ── Notification preferences ─────────────────────────────────────
            Text('Notification preferences', style: AppText.cardTitle()),
            const SizedBox(height: 10),
            Container(
              decoration: BoxDecoration(
                color: Pk.surface,
                borderRadius: Pk.rClay,
                boxShadow: Pk.clayRaisedSm,
              ),
              child: Column(
                children: [
                  _toggle('Parking alerts', _parkingAlerts,
                      (v) => setState(() => _parkingAlerts = v)),
                  Divider(color: Pk.border, height: 1, indent: 16),
                  _toggle('Booking alerts', _bookingAlerts,
                      (v) => setState(() => _bookingAlerts = v)),
                  Divider(color: Pk.border, height: 1, indent: 16),
                  _toggle('Payment alerts', _paymentAlerts,
                      (v) => setState(() => _paymentAlerts = v)),
                  Divider(color: Pk.border, height: 1, indent: 16),
                  _toggle('Promotions', _promotions,
                      (v) => setState(() => _promotions = v)),
                ],
              ),
            ),
            const SizedBox(height: 24),

            // ── Achievements ─────────────────────────────────────────────────
            Text('Achievements', style: AppText.cardTitle()),
            const SizedBox(height: 10),
            Container(
              decoration: BoxDecoration(
                color: Pk.surface,
                borderRadius: Pk.rClay,
                boxShadow: Pk.clayRaisedSm,
              ),
              child: Column(
                children: [
                  _achievement(
                    'First parking session',
                    sessionCount >= 1 ? 'Completed ✓' : '0 of 1',
                    sessionCount >= 1 ? 1.0 : 0.0,
                  ),
                  Divider(color: Pk.border, height: 1, indent: 16),
                  _achievement(
                    '10 bookings completed',
                    '${sessionCount.clamp(0, 10)} of 10',
                    (sessionCount / 10).clamp(0.0, 1.0),
                  ),
                  Divider(color: Pk.border, height: 1, indent: 16),
                  _achievement(
                    '50 hours parked',
                    '${totalHours.clamp(0, 50)} of 50 hours',
                    (totalHours / 50).clamp(0.0, 1.0),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 24),

            // ── Account options ───────────────────────────────────────────────
            Text('Account', style: AppText.cardTitle()),
            const SizedBox(height: 10),
            Container(
              decoration: BoxDecoration(
                color: Pk.surface,
                borderRadius: Pk.rClay,
                boxShadow: Pk.clayRaisedSm,
              ),
              child: Column(
                children: [
                  _option('Edit profile', Icons.edit_outlined,
                      () => _showEditSheet(context)),
                  Divider(color: Pk.border, height: 1, indent: 16),
                  _option('My vehicles', Icons.garage_outlined,
                      () => context.push('/vehicles')),
                  Divider(color: Pk.border, height: 1, indent: 16),
                  _option('Parking history', Icons.history_rounded,
                      () => context.go('/history')),
                  Divider(color: Pk.border, height: 1, indent: 16),
                  _option('Support', Icons.support_agent_rounded,
                      () => _showSupport(context)),
                  Divider(color: Pk.border, height: 1, indent: 16),
                  _option('About ParkIt', Icons.info_outline_rounded,
                      () => _showAbout(context)),
                  Divider(color: Pk.border, height: 1, indent: 16),
                  _option('Logout', Icons.logout_rounded, () async {
                    await ref.read(authProvider.notifier).logout();
                    if (context.mounted) context.go('/login');
                  }, danger: true),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  Widget _divider() => Container(
        width: 1,
        height: 40,
        color: Pk.border,
      );

  Widget _toggle(String title, bool value, ValueChanged<bool> onChanged) {
    return SwitchListTile(
      title: Text(title, style: AppText.body()),
      value: value,
      onChanged: onChanged,
      activeColor: Pk.primary,
      contentPadding: const EdgeInsets.symmetric(horizontal: 16),
    );
  }

  Widget _option(String label, IconData icon, VoidCallback onTap,
      {bool danger = false}) {
    return ListTile(
      onTap: onTap,
      leading: Icon(icon, color: danger ? Pk.danger : Pk.primary, size: 22),
      title: Text(
        label,
        style: TextStyle(
          color: danger ? Pk.danger : Pk.textPrimary,
          fontWeight: FontWeight.w600,
          fontSize: 14,
        ),
      ),
      trailing: danger
          ? null
          : const Icon(Icons.chevron_right_rounded,
              color: Pk.textMuted, size: 20),
      shape: const RoundedRectangleBorder(borderRadius: Pk.rClayMd),
    );
  }

  Widget _achievement(String title, String progress, double value) {
    return ListTile(
      leading: CircleAvatar(
        backgroundColor: Pk.indicatorBg,
        child: Icon(
          value >= 1 ? Icons.check_rounded : Icons.emoji_events_outlined,
          color: Pk.primary,
          size: 20,
        ),
      ),
      title: Text(title, style: AppText.formLabel()),
      subtitle: Padding(
        padding: const EdgeInsets.only(top: 6),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            LinearProgressIndicator(
              value: value,
              minHeight: 5,
              borderRadius: BorderRadius.circular(4),
              backgroundColor: Pk.border,
              valueColor: const AlwaysStoppedAnimation(Pk.primary),
            ),
            const SizedBox(height: 3),
            Text(progress, style: AppText.caption()),
          ],
        ),
      ),
    );
  }

  void _showEditSheet(BuildContext context) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Pk.surface,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (_) => Padding(
        padding: EdgeInsets.fromLTRB(
            24, 24, 24, 24 + MediaQuery.of(context).viewInsets.bottom),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Edit profile', style: AppText.sectionTitle()),
            const SizedBox(height: 20),
            TextField(
              controller: _name,
              decoration: pkInputDecoration(
                  hint: 'Full name', icon: Icons.person_outline_rounded),
            ),
            const SizedBox(height: 14),
            TextField(
              controller: _phone,
              keyboardType: TextInputType.phone,
              decoration: pkInputDecoration(
                  hint: 'Phone number', icon: Icons.phone_outlined),
            ),
            const SizedBox(height: 24),
            GradientButton(
              label: 'Save changes',
              loading: _saving,
              onPressed: _saving ? null : () => _save(context),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _save(BuildContext context) async {
    setState(() => _saving = true);
    try {
      await ref.read(authProvider.notifier).updateProfile(
            name: _name.text.trim(),
            phone: _phone.text.trim(),
          );
      if (context.mounted) {
        Navigator.pop(context);
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Profile updated')),
        );
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  void _showSupport(BuildContext context) => showDialog<void>(
        context: context,
        builder: (_) => AlertDialog(
          backgroundColor: Pk.surface,
          shape: const RoundedRectangleBorder(borderRadius: Pk.rClay),
          title: Text('Support', style: AppText.sectionTitle()),
          content: Text('How can we help?', style: AppText.body()),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context),
              child: const Text('Close'),
            ),
          ],
        ),
      );

  void _showAbout(BuildContext context) => showAboutDialog(
        context: context,
        applicationName: 'ParkIt',
        applicationVersion: '1.0.0',
        applicationLegalese: '© 2026 ParkIt. Smart parking made effortless.',
      );
}

// ─── Statistic tile ────────────────────────────────────────────────────────────

class _Stat extends StatelessWidget {
  final String value;
  final String label;
  const _Stat(this.value, this.label);

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(value,
            style: AppText.cardTitle()
                .copyWith(color: Pk.primary, fontSize: 22)),
        const SizedBox(height: 4),
        Text(label, style: AppText.caption()),
      ],
    );
  }
}
