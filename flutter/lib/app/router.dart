import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../features/auth/auth_screen.dart';
import '../features/cart/cart_screen.dart';
import '../features/chefs/chef_profile_screen.dart';
import '../features/chefs/chefs_screen.dart';
import '../features/checkout/checkout_screen.dart';
import '../features/dish_detail/dish_detail_screen.dart';
import '../features/favorites/favorites_screen.dart';
import '../features/help/help_screen.dart';
import '../features/home/home_screen.dart';
import '../features/menu/menu_screen.dart';
import '../features/onboarding/onboarding_screen.dart';
import '../features/orders/orders_screen.dart';
import '../features/profile/profile_screen.dart';
import '../features/shell/shell_screen.dart';
import '../features/splash/splash_screen.dart';
import '../features/story/story_screen.dart';
import '../features/tracking/tracking_screen.dart';

/// go_router — real navigation for all 13 screens + bottom-nav shell.
/// Transitions: fade-through for tabs, slide-up for detail (custom builder).
Page<dynamic> _slideUp(GoRouterState state, Widget child) => CustomTransitionPage(
      key: state.pageKey, child: child,
      transitionsBuilder: (_, anim, __, c) => SlideTransition(
        position: Tween(begin: const Offset(0, 0.06), end: Offset.zero)
            .animate(CurvedAnimation(parent: anim, curve: Curves.easeOutCubic)),
        child: FadeTransition(opacity: anim, child: c)),
    );

Page<dynamic> _fade(GoRouterState state, Widget child) => CustomTransitionPage(
      key: state.pageKey, child: child,
      transitionsBuilder: (_, anim, __, c) => FadeTransition(opacity: anim, child: c),
    );

final router = GoRouter(
  initialLocation: '/splash',
  routes: [
    GoRoute(path: '/splash', builder: (_, __) => const SplashScreen()),
    GoRoute(path: '/onboarding', builder: (_, __) => const OnboardingScreen()),
    GoRoute(path: '/auth', builder: (_, __) => const AuthScreen()),
    ShellRoute(
      builder: (_, __, child) => ShellScreen(child: child),
      routes: [
        GoRoute(path: '/home', pageBuilder: (s, _) => _fade(s, const HomeScreen())),
        GoRoute(path: '/menu', pageBuilder: (s, _) => _fade(s, const MenuScreen())),
        GoRoute(path: '/favorites', pageBuilder: (s, _) => _fade(s, const FavoritesScreen())),
        GoRoute(path: '/profile', pageBuilder: (s, _) => _fade(s, const ProfileScreen())),
      ],
    ),
    GoRoute(path: '/dish/:id', pageBuilder: (s, _) =>
        _slideUp(s, DishDetailScreen(dishId: s.pathParameters['id']!))),
    GoRoute(path: '/cart', pageBuilder: (s, _) => _slideUp(s, const CartScreen())),
    GoRoute(path: '/checkout', pageBuilder: (s, _) => _slideUp(s, const CheckoutScreen())),
    GoRoute(path: '/orders', pageBuilder: (s, _) => _slideUp(s, const OrdersScreen())),
    GoRoute(path: '/tracking/:id', pageBuilder: (s, _) =>
        _slideUp(s, TrackingScreen(orderId: s.pathParameters['id']!))),
    GoRoute(path: '/chefs', pageBuilder: (s, _) => _slideUp(s, const ChefsScreen())),
    GoRoute(path: '/chef/:id', pageBuilder: (s, _) =>
        _slideUp(s, ChefProfileScreen(chefId: s.pathParameters['id']!))),
    GoRoute(path: '/story', pageBuilder: (s, _) => _slideUp(s, const StoryScreen())),
    GoRoute(path: '/help', pageBuilder: (s, _) => _slideUp(s, const HelpScreen())),
  ],
);
