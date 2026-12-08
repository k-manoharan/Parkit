import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../providers/auth_provider.dart';
import '../theme.dart';

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _emailCtrl = TextEditingController();
  final _passCtrl = TextEditingController();
  bool _obscure = true;

  @override
  void dispose() {
    _emailCtrl.dispose();
    _passCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    await ref.read(authProvider.notifier).login(
          email: _emailCtrl.text.trim(),
          password: _passCtrl.text,
        );
    if (!mounted) return;
    ref.read(authProvider).whenOrNull(
      error: (e, _) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(e.toString()),
            backgroundColor: Pk.danger,
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final authState = ref.watch(authProvider);
    final loading = authState is AsyncLoading;

    return Scaffold(
      backgroundColor: Pk.bg,
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(28, 28, 28, 20),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 440),
              child: Form(
                key: _formKey,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // ── Brand ─────────────────────────────────────────────────
                    Center(
                      child: Column(
                        children: [
                          ClipRRect(
                            borderRadius: Pk.rClayMd,
                            child: Image.asset(
                              'assets/images/parkit_logo.png',
                              width: 64,
                              height: 64,
                              fit: BoxFit.cover,
                              errorBuilder: (_, __, ___) => Container(
                                width: 64,
                                height: 64,
                                decoration: const BoxDecoration(
                                  color: Pk.primary,
                                  borderRadius: Pk.rClayMd,
                                ),
                                child: const Icon(Icons.local_parking_rounded,
                                    color: Colors.white, size: 36),
                              ),
                            ),
                          ),
                          const SizedBox(height: 16),
                          Text('Welcome back',
                              style: AppText.welcTitle()),
                          const SizedBox(height: 6),
                          Text(
                            'Smart parking management, made effortless.',
                            style: AppText.subtitle(),
                            textAlign: TextAlign.center,
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 36),

                    // ── Email ─────────────────────────────────────────────────
                    Text('Email address', style: AppText.formLabel()),
                    const SizedBox(height: 8),
                    TextFormField(
                      key: const Key('login_email_field'),
                      controller: _emailCtrl,
                      keyboardType: TextInputType.emailAddress,
                      style: const TextStyle(
                          color: Pk.textPrimary, fontSize: 14),
                      decoration: pkInputDecoration(
                        hint: 'you@example.com',
                        icon: Icons.mail_outline_rounded,
                      ),
                      validator: (v) {
                        if (v == null || v.trim().isEmpty) {
                          return 'Email is required';
                        }
                        if (!v.contains('@')) return 'Enter a valid email';
                        return null;
                      },
                    ),
                    const SizedBox(height: 18),

                    // ── Password ──────────────────────────────────────────────
                    Text('Password', style: AppText.formLabel()),
                    const SizedBox(height: 8),
                    TextFormField(
                      key: const Key('login_password_field'),
                      controller: _passCtrl,
                      obscureText: _obscure,
                      style: const TextStyle(
                          color: Pk.textPrimary, fontSize: 14),
                      decoration: pkInputDecoration(
                        hint: '••••••••',
                        icon: Icons.lock_outline_rounded,
                        suffix: IconButton(
                          icon: Icon(
                            _obscure
                                ? Icons.visibility_outlined
                                : Icons.visibility_off_outlined,
                            color: Pk.textMuted,
                            size: 20,
                          ),
                          onPressed: () =>
                              setState(() => _obscure = !_obscure),
                        ),
                      ),
                      validator: (v) => (v == null || v.isEmpty)
                          ? 'Password is required'
                          : null,
                    ),
                    const SizedBox(height: 26),

                    // ── Submit ────────────────────────────────────────────────
                    SizedBox(
                      width: double.infinity,
                      height: 52,
                      child: FilledButton(
                        key: const Key('login_submit_button'),
                        onPressed: loading ? null : _submit,
                        child: loading
                            ? const SizedBox(
                                width: 20,
                                height: 20,
                                child: CircularProgressIndicator(
                                    color: Colors.white, strokeWidth: 2),
                              )
                            : Text('Sign in', style: AppText.button()),
                      ),
                    ),
                    const SizedBox(height: 22),

                    // ── Register link ─────────────────────────────────────────
                    Center(
                      child: GestureDetector(
                        onTap: () => context.push('/register'),
                        child: Text.rich(
                          TextSpan(
                            text: "Don't have an account? ",
                            style: AppText.caption(),
                            children: [
                              TextSpan(
                                text: 'Create one',
                                style: TextStyle(
                                  color: Pk.primary,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 24),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
