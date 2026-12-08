import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../theme.dart';

/// Shared bottom navigation bar used by the three main shell screens
/// (Home, History/Bookings, Profile). Mirrors the NavigationBar style from
/// Parkit_frontend with rounded corners and a mint selection indicator.
class AppBottomNav extends StatelessWidget {
  /// 0 = Home, 1 = Bookings / History, 2 = Profile
  final int currentIndex;

  const AppBottomNav({super.key, required this.currentIndex});

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: const BoxDecoration(
        color: Pk.surface,
        border: Border(top: BorderSide(color: Pk.border, width: 1)),
      ),
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          child: ClipRRect(
            borderRadius: Pk.rClay,
            child: NavigationBar(
              selectedIndex: currentIndex,
              onDestinationSelected: (index) {
                const routes = ['/home', '/history', '/profile'];
                if (index != currentIndex) {
                  context.go(routes[index]);
                }
              },
              destinations: const [
                NavigationDestination(
                  icon: Icon(Icons.home_outlined),
                  selectedIcon: Icon(Icons.home_rounded),
                  label: 'Home',
                ),
                NavigationDestination(
                  icon: Icon(Icons.receipt_long_outlined),
                  selectedIcon: Icon(Icons.receipt_long_rounded),
                  label: 'Bookings',
                ),
                NavigationDestination(
                  icon: Icon(Icons.person_outline_rounded),
                  selectedIcon: Icon(Icons.person_rounded),
                  label: 'Profile',
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
