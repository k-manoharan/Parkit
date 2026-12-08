import 'dart:math' as math;
import 'package:flutter/material.dart';

import '../styles.dart';

/// Reusable animated payment success visual indicator.
///
/// Features an expanding ripple ring, an emerald circle badge, and a smooth
/// animated checkmark path, followed by subtle confetti particles.
class PaymentSuccessAnimation extends StatefulWidget {
  const PaymentSuccessAnimation({
    this.size = 180,
    this.color = AppColors.primary,
    super.key,
  });

  final double size;
  final Color color;

  @override
  State<PaymentSuccessAnimation> createState() => _PaymentSuccessAnimationState();
}

class _PaymentSuccessAnimationState extends State<PaymentSuccessAnimation>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final Animation<double> _scaleAnimation;
  late final Animation<double> _checkAnimation;
  late final Animation<double> _rippleAnimation;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1400),
    );

    _scaleAnimation = CurvedAnimation(
      parent: _controller,
      curve: const Interval(0.0, 0.45, curve: Curves.elasticOut),
    );

    _checkAnimation = CurvedAnimation(
      parent: _controller,
      curve: const Interval(0.35, 0.75, curve: Curves.easeOutCubic),
    );

    _rippleAnimation = CurvedAnimation(
      parent: _controller,
      curve: const Interval(0.0, 0.7, curve: Curves.easeOut),
    );

    _controller.forward();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: widget.size,
      height: widget.size,
      child: ClipRect(
        child: AnimatedBuilder(
          animation: _controller,
          builder: (context, child) {
            return CustomPaint(
              painter: _PaymentSuccessPainter(
                scale: _scaleAnimation.value,
                checkProgress: _checkAnimation.value,
                rippleProgress: _rippleAnimation.value,
                color: widget.color,
              ),
              size: Size(widget.size, widget.size),
            );
          },
        ),
      ),
    );
  }
}

class _PaymentSuccessPainter extends CustomPainter {
  _PaymentSuccessPainter({
    required this.scale,
    required this.checkProgress,
    required this.rippleProgress,
    required this.color,
  });

  final double scale;
  final double checkProgress;
  final double rippleProgress;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final baseRadius = size.width * 0.28;

    // 1. Expanding outer ripple ring
    if (rippleProgress > 0 && rippleProgress < 1.0) {
      final ripplePaint = Paint()
        ..color = color.withValues(alpha: (1.0 - rippleProgress) * 0.35)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 3.0;
      final currentRipple = baseRadius + (size.width * 0.18 * rippleProgress);
      canvas.drawCircle(center, currentRipple, ripplePaint);
    }

    // 2. Main circle
    final circlePaint = Paint()
      ..color = color
      ..style = PaintingStyle.fill;
    final radius = baseRadius * scale.clamp(0.0, 1.2);
    canvas.drawCircle(center, radius, circlePaint);

    // 3. Animated checkmark
    if (checkProgress > 0) {
      final checkPaint = Paint()
        ..color = Colors.white
        ..style = PaintingStyle.stroke
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round
        ..strokeWidth = math.max(3.0, size.width * 0.035);

      final checkPath = Path();
      final p1 = Offset(center.dx - baseRadius * 0.38, center.dy + baseRadius * 0.02);
      final p2 = Offset(center.dx - baseRadius * 0.08, center.dy + baseRadius * 0.32);
      final p3 = Offset(center.dx + baseRadius * 0.42, center.dy - baseRadius * 0.28);

      final seg1Len = (p2 - p1).distance;
      final seg2Len = (p3 - p2).distance;
      final totalLen = seg1Len + seg2Len;

      final currentLen = totalLen * checkProgress.clamp(0.0, 1.0);

      checkPath.moveTo(p1.dx, p1.dy);
      if (currentLen <= seg1Len) {
        final t = currentLen / seg1Len;
        final currentPoint = Offset.lerp(p1, p2, t)!;
        checkPath.lineTo(currentPoint.dx, currentPoint.dy);
      } else {
        checkPath.lineTo(p2.dx, p2.dy);
        final t = (currentLen - seg1Len) / seg2Len;
        final currentPoint = Offset.lerp(p2, p3, t)!;
        checkPath.lineTo(currentPoint.dx, currentPoint.dy);
      }

      canvas.drawPath(checkPath, checkPaint);
    }
  }

  @override
  bool shouldRepaint(covariant _PaymentSuccessPainter oldDelegate) {
    return oldDelegate.scale != scale ||
        oldDelegate.checkProgress != checkProgress ||
        oldDelegate.rippleProgress != rippleProgress ||
        oldDelegate.color != color;
  }
}
