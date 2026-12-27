import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/di.dart';
import '../../app/theme.dart';
import '../../core/widgets/skyline.dart';

/// AUTH — Google sign-in (Firebase Auth, same project as web) + guest.
/// Staff accounts (web src/lib/staff.ts) get kitchen access on web admin;
/// the app keeps customer flows anonymous-friendly like the web checkout.
class AuthScreen extends ConsumerStatefulWidget {
  const AuthScreen({super.key});
  @override
  ConsumerState<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends ConsumerState<AuthScreen> {
  bool _busy = false;

  @override
  Widget build(BuildContext context) {
    final s = ref.watch(stringsProvider);
    return Scaffold(
      backgroundColor: AppColors.navy,
      body: SafeArea(child: Center(child: Padding(
        padding: const EdgeInsets.all(28),
        child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
          const Text('bongofoodie', style: TextStyle(color: Colors.white, fontSize: 32, fontWeight: FontWeight.w900))
              .animate().fadeIn(duration: 500.ms).slideY(begin: 0.2, end: 0, duration: 500.ms),
          const SizedBox(height: 8),
          Text(s.sw ? 'Ladha ya Bongo, mkoani kwako.' : 'Taste of Bongo, at your doorstep.',
            style: const TextStyle(color: Colors.white70, fontSize: 15)),
          const SizedBox(height: 36),
          SizedBox(
            width: double.infinity,
            child: ElevatedButton.icon(
              style: ElevatedButton.styleFrom(backgroundColor: Colors.white,
                foregroundColor: AppColors.navy),
              onPressed: _busy ? null : () => _google(ref),
              icon: const Text('G', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: AppColors.orange)),
              label: Text(s.signInGoogle),
            ),
          ),
          const SizedBox(height: 12),
          SizedBox(
            width: double.infinity,
            child: OutlinedButton(
              style: OutlinedButton.styleFrom(foregroundColor: Colors.white,
                side: const BorderSide(color: Colors.white)),
              onPressed: _busy ? null : () => _guest(ref),
              child: Text(s.continueGuest),
            ),
          ),
          const SizedBox(height: 24),
          AnimatedSkyline(color: AppColors.orange.withValues(alpha: 0.7), height: 70),
        ]),
      ))),
    );
  }

  String _googleError(Object e, bool sw) {
    if (e is StateError && e.message == 'firebase_unavailable') {
      return sw ? 'Huduma ya akaunti haijapatikana. Jaribu tena baada ya kuingia mtandaoni.'
          : 'Account service is unavailable. Try again when online.';
    }
    if (e is StateError && e.message == 'google_no_id_token') {
      return sw ? 'Google haikutoa uthibitisho. Jaribu tena.'
          : 'Google did not return a sign-in token. Try again.';
    }
    if (e is FirebaseAuthException) {
      if (e.code == 'operation-not-allowed') {
        return sw ? 'Kuingia kwa Google hakujawashwa kwenye mfumo.'
            : 'Google sign-in is not enabled for this app.';
      }
      if (e.code == 'network-request-failed') {
        return sw ? 'Hakuna mtandao. Angalia intaneti na ujaribu tena.'
            : 'No connection. Check the internet and try again.';
      }
    }
    if (e is PlatformException && e.code == 'network_error') {
      return sw ? 'Hakuna mtandao. Angalia intaneti na ujaribu tena.'
          : 'No connection. Check the internet and try again.';
    }
    return sw ? 'Kuingia kwa Google hakukamilika. Jaribu tena.'
        : 'Google sign-in did not complete. Try again.';
  }

  void _notice(String text) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));
  }

  Future<void> _google(WidgetRef ref) async {
    setState(() => _busy = true);
    HapticFeedback.mediumImpact();
    try {
      final ok = await ref.read(authRepoProvider).signInWithGoogle();
      if (!mounted) return;
      if (ok) {
        context.go('/home');
      } else {
        _notice(ref.read(stringsProvider).sw
            ? 'Umeghairi kuingia kwa Google.'
            : 'Google sign-in was cancelled.');
      }
    } catch (e) {
      if (mounted) _notice(_googleError(e, ref.read(stringsProvider).sw));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _guest(WidgetRef ref) async {
    setState(() => _busy = true);
    try {
      await ref.read(authRepoProvider).signInAnonymously();
      if (mounted) context.go('/home');
    } catch (_) {
      if (mounted) {
        _notice(ref.read(stringsProvider).sw
            ? 'Kuendelea kama mgeni hakukamilika. Jaribu tena.'
            : 'Could not continue as guest. Try again.');
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }
}
