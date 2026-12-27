import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:maplibre_gl/maplibre_gl.dart';

import '../../app/theme.dart';

/// Dar es Salaam maps powered by MapLibre (free, open-source, no API key)
/// with the OpenFreeMap "Liberty" style — a clean Google/Apple-Maps-like
/// look. Falls back to the CARTO Voyager style, then to a friendly
/// placeholder, when tiles can't be reached.
///
/// Both widgets have on-map zoom controls (+ / − / fit-all) and an expand
/// button that opens the map full-screen ("maxed").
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

/// Shared style-watch, circle-dot and map-control helpers.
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

  /// Small round white map control button (+ / − / fit / expand).
  Widget ctlBtn(IconData icon, String tip, VoidCallback fn) => Semantics(
        label: tip,
        button: true,
        child: Material(
          color: Colors.white,
          shape: const CircleBorder(),
          elevation: 3,
          shadowColor: Colors.black26,
          child: InkWell(
            customBorder: const CircleBorder(),
            onTap: fn,
            child: SizedBox(
                width: 38,
                height: 38,
                child: Icon(icon, size: 20, color: AppColors.navy)),
          ),
        ),
      );

  /// Zoom / fit / expand button column shown at the map's top-right.
  Widget controlColumn(
          {required VoidCallback onZoomIn,
          required VoidCallback onZoomOut,
          required VoidCallback onFit,
          required VoidCallback onExpand,
          required bool expandable}) =>
      Positioned(
        top: 10,
        right: 10,
        child: Column(children: [
          ctlBtn(Icons.add_rounded, 'Zoom ndani', onZoomIn),
          const SizedBox(height: 8),
          ctlBtn(Icons.remove_rounded, 'Zoom nje', onZoomOut),
          const SizedBox(height: 8),
          ctlBtn(Icons.center_focus_strong_rounded, 'Ona yote (Dar)', onFit),
          if (expandable) ...[
            const SizedBox(height: 8),
            ctlBtn(Icons.fullscreen_rounded, 'Ramani kubwa', onExpand),
          ],
        ]),
      );

  /// Rounded card frame with loading / offline placeholders over the map.
  Widget mapFrame(
      {required double height,
      required Widget child,
      String? hint,
      List<Widget> overlay = const []}) {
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
          ...overlay,
        ]),
      ),
    );
  }
}

/// Interactive Dar es Salaam map picker: shows a pin at [lat]/[lng];
/// tapping the map moves the pin and reports the new point via [onPick]
/// (checkout snaps it to the nearest delivery area). Has zoom-out/fit
/// controls and a full-screen expand button.
class DarMapPicker extends StatefulWidget {
  final double lat, lng, height;
  final void Function(double lat, double lng) onPick;
  final String loadingHint, title;
  final bool expandable;
  const DarMapPicker(
      {super.key,
      required this.lat,
      required this.lng,
      required this.onPick,
      this.height = 230,
      this.loadingHint = 'Ramani inapakiwa…',
      this.title = 'Chagua eneo kwenye ramani',
      this.expandable = true});
  @override
  State<DarMapPicker> createState() => _DarMapPickerState();
}

class _DarMapPickerState extends State<DarMapPicker>
    with _DarMapMixin<DarMapPicker> {
  double _pinLat = 0, _pinLng = 0;
  double _zoom = 13;

  @override
  void initState() {
    super.initState();
    _pinLat = widget.lat;
    _pinLng = widget.lng;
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

  void _zoomIn() {
    _zoom = (_zoom + 1).clamp(9.0, 17.0);
    flyTo(_pinLat, _pinLng, _zoom);
  }

  void _zoomOut() {
    _zoom = (_zoom - 1).clamp(9.0, 17.0);
    flyTo(_pinLat, _pinLng, _zoom);
  }

  void _fitDar() {
    _zoom = 10.2;
    flyTo(-6.79, 39.25, _zoom);
  }

  void _expand() {
    showDialog<void>(
      context: context,
      barrierDismissible: true,
      builder: (ctx) => Scaffold(
        appBar: AppBar(title: Text(widget.title)),
        body: LayoutBuilder(
          builder: (_, c) => Padding(
            padding: const EdgeInsets.all(16),
            child: DarMapPicker(
              lat: _pinLat,
              lng: _pinLng,
              title: widget.title,
              expandable: false,
              loadingHint: widget.loadingHint,
              height: c.maxHeight,
              onPick: (la, lo) {
                widget.onPick(la, lo);
                Navigator.of(ctx).pop();
              },
            ),
          ),
        ),
      ),
    );
  }

  @override
  void didUpdateWidget(covariant DarMapPicker old) {
    super.didUpdateWidget(old);
    if ((old.lat - widget.lat).abs() > 1e-9 ||
        (old.lng - widget.lng).abs() > 1e-9) {
      _pinLat = widget.lat;
      _pinLng = widget.lng;
      if (loaded) {
        _drawPin(widget.lat, widget.lng);
        flyTo(widget.lat, widget.lng, 13);
        _zoom = 13;
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return mapFrame(
      height: widget.height,
      hint: widget.loadingHint,
      overlay: [
        controlColumn(
          onZoomIn: _zoomIn,
          onZoomOut: _zoomOut,
          onFit: _fitDar,
          onExpand: _expand,
          expandable: widget.expandable,
        ),
      ],
      child: MapLibreMap(
        styleString: styleUrl,
        initialCameraPosition:
            CameraPosition(target: LatLng(widget.lat, widget.lng), zoom: 13),
        onMapCreated: (c) => controller = c,
        onStyleLoadedCallback: () {
          onStyleReady();
          _drawPin(_pinLat, _pinLng);
        },
        onMapClick: (point, coordinates) {
          _pinLat = coordinates.latitude;
          _pinLng = coordinates.longitude;
          _drawPin(_pinLat, _pinLng);
          widget.onPick(_pinLat, _pinLng);
        },
        scrollGesturesEnabled: true,
        zoomGesturesEnabled: true,
        rotateGesturesEnabled: false,
        tiltGesturesEnabled: false,
      ),
    );
  }
}

/// Live order route map — like the website: a dotted path from the
/// kitchen (starting point) to your area (delivery point). Dots turn
/// orange as [progress] (0..1) advances and the rider dot smoothly
/// animates along the path toward the current progress. Zoom controls,
/// fit-to-route button and full-screen expand included.
class DarRouteMap extends StatefulWidget {
  final double fromLat, fromLng, toLat, toLng, progress, height;
  final String title;
  final bool expandable;
  const DarRouteMap(
      {super.key,
      required this.fromLat,
      required this.fromLng,
      required this.toLat,
      required this.toLng,
      required this.progress,
      this.height = 210,
      this.title = 'Njia ya oda',
      this.expandable = true});
  @override
  State<DarRouteMap> createState() => _DarRouteMapState();
}

class _DarRouteMapState extends State<DarRouteMap>
    with _DarMapMixin<DarRouteMap> {
  double _zoom = 12;
  double _shown = 0; // rider position currently displayed (animated)
  bool _riderInit = false;
  Timer? _riderTimer;
  final List<Circle> _riderDots = [];

  double get _midLat => (widget.fromLat + widget.toLat) / 2;
  double get _midLng => (widget.fromLng + widget.toLng) / 2;

  /// Zoom that frames the whole kitchen → customer route.
  double get _fitZoom {
    final dLat = (widget.toLat - widget.fromLat).abs();
    final dLng = (widget.toLng - widget.fromLng).abs();
    final km = math.sqrt(dLat * dLat + dLng * dLng) * 111;
    if (km > 18) return 10.6;
    if (km > 10) return 11.4;
    if (km > 5) return 12.4;
    return 13.2;
  }

  @override
  void initState() {
    super.initState();
    _zoom = _fitZoom;
    watchStyle();
  }

  @override
  void dispose() {
    _riderTimer?.cancel();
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

  /// Static route: dotted path (orange = covered) + both endpoints.
  Future<void> _drawRoute() async {
    await clearDots();
    const n = 26;
    final covered = (_shown.clamp(0.0, 1.0) * n).round();
    for (var i = 0; i <= n; i++) {
      final (lat, lng) = _pointAt(i / n);
      final done = i <= covered;
      await dot(lat, lng, done ? _cOrange : _cMist, done ? 5.2 : 4.2);
    }
    await dot(widget.fromLat, widget.fromLng, _cWhite, 14);
    await dot(widget.fromLat, widget.fromLng, _cNavy, 9);
    await dot(widget.toLat, widget.toLng, _cWhite, 14);
    await dot(widget.toLat, widget.toLng, _cGreen, 9);
  }

  Future<void> _drawRider() async {
    final c = controller;
    if (c == null) return;
    if (_riderDots.isNotEmpty) {
      try {
        await c.removeCircles(List<Circle>.from(_riderDots));
      } catch (_) {}
      _riderDots.clear();
    }
    if (_shown <= 0.01 || _shown >= 0.99) return;
    final (lat, lng) = _pointAt(_shown.clamp(0.0, 1.0));
    try {
      _riderDots.add(await c.addCircle(CircleOptions(
          geometry: LatLng(lat, lng),
          circleColor: _cWhite,
          circleRadius: 16)));
      _riderDots.add(await c.addCircle(CircleOptions(
          geometry: LatLng(lat, lng),
          circleColor: _cOrange,
          circleRadius: 11)));
    } catch (_) {}
  }

  /// Smoothly glide the rider dot toward the real order progress.
  void _startRiderAnim() {
    _riderTimer?.cancel();
    _riderTimer = Timer.periodic(const Duration(milliseconds: 50), (_) {
      if (!mounted) {
        _riderTimer?.cancel();
        return;
      }
      final target = widget.progress.clamp(0.0, 1.0);
      final diff = target - _shown;
      if (diff.abs() < 0.01) {
        _shown = target;
        _riderTimer?.cancel();
        _drawRider();
        return;
      }
      _shown += diff.sign * 0.02;
      _drawRider();
    });
  }

  void _zoomIn() {
    _zoom = (_zoom + 1).clamp(9.0, 17.0);
    flyTo(_midLat, _midLng, _zoom);
  }

  void _zoomOut() {
    _zoom = (_zoom - 1).clamp(9.0, 17.0);
    flyTo(_midLat, _midLng, _zoom);
  }

  void _fitRoute() {
    _zoom = _fitZoom;
    flyTo(_midLat, _midLng, _zoom);
  }

  void _expand() {
    showDialog<void>(
      context: context,
      barrierDismissible: true,
      builder: (ctx) => Scaffold(
        appBar: AppBar(title: Text(widget.title)),
        body: LayoutBuilder(
          builder: (_, c) => Padding(
            padding: const EdgeInsets.all(16),
            child: DarRouteMap(
              fromLat: widget.fromLat,
              fromLng: widget.fromLng,
              toLat: widget.toLat,
              toLng: widget.toLng,
              progress: widget.progress,
              title: widget.title,
              expandable: false,
              height: c.maxHeight,
            ),
          ),
        ),
      ),
    );
  }

  @override
  void didUpdateWidget(covariant DarRouteMap old) {
    super.didUpdateWidget(old);
    final endpointsChanged = old.fromLat != widget.fromLat ||
        old.fromLng != widget.fromLng ||
        old.toLat != widget.toLat ||
        old.toLng != widget.toLng;
    if (endpointsChanged) {
      _zoom = _fitZoom;
      _riderInit = false;
      if (loaded) {
        flyTo(_midLat, _midLng, _zoom);
        _drawRoute().then((_) => _drawRider());
      }
    } else if (old.progress != widget.progress && loaded) {
      _drawRoute();
      _startRiderAnim();
    }
  }

  @override
  Widget build(BuildContext context) {
    return mapFrame(
      height: widget.height,
      overlay: [
        controlColumn(
          onZoomIn: _zoomIn,
          onZoomOut: _zoomOut,
          onFit: _fitRoute,
          onExpand: _expand,
          expandable: widget.expandable,
        ),
      ],
      child: MapLibreMap(
        styleString: styleUrl,
        initialCameraPosition:
            CameraPosition(target: LatLng(_midLat, _midLng), zoom: _zoom),
        onMapCreated: (c) => controller = c,
        onStyleLoadedCallback: () {
          onStyleReady();
          if (!_riderInit) {
            _shown = widget.progress.clamp(0.0, 1.0);
            _riderInit = true;
          }
          _drawRoute().then((_) => _drawRider());
        },
        scrollGesturesEnabled: false,
        zoomGesturesEnabled: true,
        rotateGesturesEnabled: false,
        tiltGesturesEnabled: false,
      ),
    );
  }
}
