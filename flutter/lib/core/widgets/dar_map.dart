import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:maplibre_gl/maplibre_gl.dart';

import '../../app/theme.dart';

/// Dar es Salaam maps powered by MapLibre (free, open-source, no API key)
/// with the OpenFreeMap "Liberty" style — a clean Google/Apple-Maps-like
/// look. Falls back to the CARTO Voyager style, then to a friendly
/// placeholder, when tiles can't be reached.
const kKitchenLat = -6.782; // Kijitonyama kitchen
const kKitchenLng = 39.233;
const _styleLiberty = 'https://openfreemap.org/styles/liberty';
const _styleVoyager =
    'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json';

const _cNavy = '#0B1B33';
const _cOrange = '#F58220';
const _cGreen = '#2FA45C';
const _cMist = '#B9E0DC';
const _cWhite = '#FFFFFF';

/// Shared style-watch + circle-dot helpers for the Dar maps.
mixin _DarMapMixin<T extends StatefulWidget> on State<T> {
  MapLibreMapController? controller;
  String styleUrl = _styleLiberty;
  bool loaded = false;
  bool failed = false;
  Timer? _t1;
  Timer? _t2;
  final List<Circle> _dots = [];

  void watchStyle() {
    _t1 = Timer(const Duration(seconds: 8), () {
      if (!mounted || loaded) return;
      setState(() => styleUrl = _styleVoyager);
      _t2 = Timer(const Duration(seconds: 8), () {
        if (mounted && !loaded) setState(() => failed = true);
      });
    });
  }

  void cancelStyleWatch() {
    _t1?.cancel();
    _t2?.cancel();
  }

  void onStyleReady() {
    cancelStyleWatch();
    if (mounted && !loaded) setState(() => loaded = true);
    if (mounted && failed) setState(() => failed = false);
  }

  Future<void> dot(double lat, double lng, String color, double radius,
      {double opacity = 1}) async {
    final c = controller;
    if (c == null) return;
    try {
      _dots.add(await c.addCircle(CircleOptions(
        geometry: LatLng(lat, lng),
        circleColor: color,
        circleRadius: radius,
        circleOpacity: opacity,
      )));
    } catch (_) {/* style is changing — ignore */}
  }

  Future<void> clearDots() async {
    final c = controller;
    if (c == null || _dots.isEmpty) return;
    final old = List<Circle>.from(_dots);
    _dots.clear();
    try {
      await c.removeCircles(old);
    } catch (_) {/* stale ids after a style reload */}
  }

  Future<void> flyTo(double lat, double lng, double zoom) async {
    try {
      await controller?.animateCamera(CameraUpdate.newCameraPosition(
          CameraPosition(target: LatLng(lat, lng), zoom: zoom)));
    } catch (_) {}
  }

  /// Rounded card frame with loading / offline placeholders over the map.
  Widget mapFrame(
      {required double height, required Widget child, String? hint}) {
    return Container(
      height: height,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AppRadius.card),
        border: Border.all(color: AppColors.mist),
        boxShadow: [cardShadow()],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(AppRadius.card),
        child: Stack(children: [
          Positioned.fill(child: child),
          if (!loaded && !failed)
            Positioned.fill(
                child: Container(
              color: AppColors.sky,
              child: Center(
                  child: Column(mainAxisSize: MainAxisSize.min, children: [
                const SizedBox(
                    width: 26,
                    height: 26,
                    child: CircularProgressIndicator(
                        strokeWidth: 3, color: AppColors.orange)),
                const SizedBox(height: 10),
                Text(hint ?? 'Ramani inapakiwa…',
                    style: const TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                        color: AppColors.navy)),
              ])),
            )),
          if (failed)
            Positioned.fill(
                child: Container(
              color: AppColors.sky,
              child: Center(
                  child: Column(mainAxisSize: MainAxisSize.min, children: [
                const Icon(Icons.map_outlined,
                    size: 40, color: AppColors.navy40),
                const SizedBox(height: 8),
                const Text('Ramani inahitaji mtandao',
                    style: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                        color: AppColors.navy40)),
              ])),
            )),
        ]),
      ),
    );
  }
}

/// Interactive Dar es Salaam map picker: shows a pin at [lat]/[lng];
/// tapping the map moves the pin and reports the new point via [onPick]
/// (checkout snaps it to the nearest delivery area).
class DarMapPicker extends StatefulWidget {
  final double lat, lng, height;
  final void Function(double lat, double lng) onPick;
  final String loadingHint;
  const DarMapPicker(
      {super.key,
      required this.lat,
      required this.lng,
      required this.onPick,
      this.height = 230,
      this.loadingHint = 'Ramani inapakiwa…'});
  @override
  State<DarMapPicker> createState() => _DarMapPickerState();
}

class _DarMapPickerState extends State<DarMapPicker>
    with _DarMapMixin<DarMapPicker> {
  @override
  void initState() {
    super.initState();
    watchStyle();
  }

  @override
  void dispose() {
    cancelStyleWatch();
    super.dispose();
  }

  Future<void> _drawPin(double lat, double lng) async {
    await clearDots();
    await dot(lat, lng, _cWhite, 17);
    await dot(lat, lng, _cOrange, 12);
    await dot(lat, lng, _cWhite, 4.5);
  }

  @override
  void didUpdateWidget(covariant DarMapPicker old) {
    super.didUpdateWidget(old);
    if ((old.lat - widget.lat).abs() > 1e-9 ||
        (old.lng - widget.lng).abs() > 1e-9) {
      if (loaded) {
        _drawPin(widget.lat, widget.lng);
        flyTo(widget.lat, widget.lng, 13);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return mapFrame(
      height: widget.height,
      hint: widget.loadingHint,
      child: MapLibreMap(
        styleString: styleUrl,
        initialCameraPosition:
            CameraPosition(target: LatLng(widget.lat, widget.lng), zoom: 13),
        onMapCreated: (c) => controller = c,
        onStyleLoadedCallback: () {
          onStyleReady();
          _drawPin(widget.lat, widget.lng);
        },
        onMapClick: (point, coordinates) {
          _drawPin(coordinates.latitude, coordinates.longitude);
          widget.onPick(coordinates.latitude, coordinates.longitude);
        },
        scrollGesturesEnabled: true,
        zoomGesturesEnabled: true,
        rotateGesturesEnabled: false,
        tiltGesturesEnabled: false,
      ),
    );
  }
}

/// Live order route map: dotted path from the kitchen to the customer's
/// area; dots turn orange as [progress] (0..1) advances and a rider dot
/// rides along the path.
class DarRouteMap extends StatefulWidget {
  final double fromLat, fromLng, toLat, toLng, progress, height;
  const DarRouteMap(
      {super.key,
      required this.fromLat,
      required this.fromLng,
      required this.toLat,
      required this.toLng,
      required this.progress,
      this.height = 210});
  @override
  State<DarRouteMap> createState() => _DarRouteMapState();
}

class _DarRouteMapState extends State<DarRouteMap>
    with _DarMapMixin<DarRouteMap> {
  @override
  void initState() {
    super.initState();
    watchStyle();
  }

  @override
  void dispose() {
    cancelStyleWatch();
    super.dispose();
  }

  /// Point on a gentle quadratic curve from kitchen to customer.
  (double, double) _pointAt(double t) {
    final mx = (widget.fromLat + widget.toLat) / 2;
    final my = (widget.fromLng + widget.toLng) / 2;
    final dx = widget.toLng - widget.fromLng;
    final dy = widget.toLat - widget.fromLat;
    final len = math.sqrt(dx * dx + dy * dy);
    final safe = len == 0 ? 1.0 : len;
    final off = len * 0.16;
    final cx = mx - dy / safe * off;
    final cy = my + dx / safe * off;
    final u = 1 - t;
    return (
      u * u * widget.fromLat + 2 * u * t * cx + t * t * widget.toLat,
      u * u * widget.fromLng + 2 * u * t * cy + t * t * widget.toLng,
    );
  }

  double get _zoom {
    final dLat = (widget.toLat - widget.fromLat).abs();
    final dLng = (widget.toLng - widget.fromLng).abs();
    final km = math.sqrt(dLat * dLat + dLng * dLng) * 111;
    if (km > 18) return 10.6;
    if (km > 10) return 11.4;
    if (km > 5) return 12.4;
    return 13.2;
  }

  Future<void> _draw() async {
    await clearDots();
    const n = 26;
    final covered = (widget.progress.clamp(0.0, 1.0) * n).round();
    for (var i = 0; i <= n; i++) {
      final (lat, lng) = _pointAt(i / n);
      final done = i <= covered;
      await dot(lat, lng, done ? _cOrange : _cMist, done ? 5.2 : 4.2);
    }
    await dot(widget.fromLat, widget.fromLng, _cWhite, 14);
    await dot(widget.fromLat, widget.fromLng, _cNavy, 9);
    await dot(widget.toLat, widget.toLng, _cWhite, 14);
    await dot(widget.toLat, widget.toLng, _cGreen, 9);
    if (widget.progress > 0.01 && widget.progress < 0.99) {
      final (lat, lng) = _pointAt(widget.progress.clamp(0.0, 1.0));
      await dot(lat, lng, _cWhite, 16);
      await dot(lat, lng, _cOrange, 11);
    }
  }

  @override
  void didUpdateWidget(covariant DarRouteMap old) {
    super.didUpdateWidget(old);
    if (loaded &&
        (old.progress != widget.progress ||
            old.toLat != widget.toLat ||
            old.toLng != widget.toLng)) {
      _draw();
    }
  }

  @override
  Widget build(BuildContext context) {
    final midLat = (widget.fromLat + widget.toLat) / 2;
    final midLng = (widget.fromLng + widget.toLng) / 2;
    return mapFrame(
      height: widget.height,
      child: MapLibreMap(
        styleString: styleUrl,
        initialCameraPosition:
            CameraPosition(target: LatLng(midLat, midLng), zoom: _zoom),
        onMapCreated: (c) => controller = c,
        onStyleLoadedCallback: () {
          onStyleReady();
          _draw();
        },
        scrollGesturesEnabled: false,
        zoomGesturesEnabled: true,
        rotateGesturesEnabled: false,
        tiltGesturesEnabled: false,
      ),
    );
  }
}
