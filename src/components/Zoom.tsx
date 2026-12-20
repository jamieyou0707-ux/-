import { useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import {
  GestureDetector,
  PointerType,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 5;

export type View2D = { s: number; tx: number; ty: number };
type Size = { width: number; height: number };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * 확대·이동 상태. 두 손가락 벌리기(핀치)로 확대하고, 끌어서 옮깁니다.
 * `canPan`으로 어떤 손가락/펜의 끌기를 화면 이동으로 볼지 정해요. (손글씨 판은 펜 끌기를 그리기로 써야 해서)
 * 화면 좌표 (x, y) → 내용 좌표: ((x - tx) / s, (y - ty) / s)
 */
export function useZoom({
  canPan,
  doubleTap: doubleTapOn = true,
}: {
  canPan?: (pointerType: PointerType, pointers: number) => boolean;
  /** 두 번 탭해서 확대/원래대로. 손글씨 판에서는 점 찍기와 헷갈려서 끕니다. */
  doubleTap?: boolean;
} = {}) {
  const [view, setViewState] = useState<View2D>({ s: 1, tx: 0, ty: 0 });
  const viewRef = useRef(view);
  const viewport = useRef<Size>({ width: 0, height: 0 });
  const content = useRef<Size | null>(null);
  const canPanRef = useRef(canPan);
  canPanRef.current = canPan;

  function setView(next: View2D) {
    // 내용이 화면 밖으로 다 빠져나가지 않게 잡아 둡니다.
    const vp = viewport.current;
    const c = content.current ?? vp;
    const s = clamp(next.s, MIN_ZOOM, MAX_ZOOM);
    const minX = Math.min(0, vp.width - c.width * s);
    const minY = Math.min(0, vp.height - c.height * s);
    const v = { s, tx: clamp(next.tx, minX, 0), ty: clamp(next.ty, minY, 0) };
    viewRef.current = v;
    setViewState(v);
  }

  /** (fx, fy) 지점을 중심으로 factor배 */
  function zoomAt(factor: number, fx = viewport.current.width / 2, fy = viewport.current.height / 2) {
    const v = viewRef.current;
    const s = clamp(v.s * factor, MIN_ZOOM, MAX_ZOOM);
    const k = s / v.s;
    setView({ s, tx: fx - (fx - v.tx) * k, ty: fy - (fy - v.ty) * k });
  }

  const pinch = usePinchGesture({
    runOnJS: true,
    onUpdate: (e) => zoomAt(e.scaleChange, e.focalX, e.focalY),
  });

  const pan = usePanGesture({
    runOnJS: true,
    minDistance: 2,
    onUpdate: (e) => {
      const ok = canPanRef.current ? canPanRef.current(e.pointerType, e.numberOfPointers) : true;
      if (!ok) return;
      const v = viewRef.current;
      setView({ ...v, tx: v.tx + e.changeX, ty: v.ty + e.changeY });
    },
  });

  const doubleTap = useTapGesture({
    runOnJS: true,
    enabled: doubleTapOn,
    numberOfTaps: 2,
    maxDistance: 12,
    onDeactivate: (e) => {
      if (e.pointerType === PointerType.STYLUS) return;
      if (viewRef.current.s > 1.01) setView({ s: 1, tx: 0, ty: 0 });
      else zoomAt(2.5, e.x, e.y);
    },
  });

  const navGesture = useSimultaneousGestures(pinch, pan, doubleTap);

  return {
    view,
    navGesture,
    zoomIn: () => zoomAt(1.5),
    zoomOut: () => zoomAt(1 / 1.5),
    reset: () => setView({ s: 1, tx: 0, ty: 0 }),
    setViewport: (size: Size) => {
      viewport.current = size;
      setView(viewRef.current);
    },
    setContent: (size: Size | null) => {
      content.current = size;
      setView(viewRef.current);
    },
    toContent: (x: number, y: number) => {
      const v = viewRef.current;
      return { x: (x - v.tx) / v.s, y: (y - v.ty) / v.s };
    },
  };
}

/** 확대 단추: − 150% + (가운데를 누르면 원래 크기) */
export function ZoomControls({
  scale,
  onIn,
  onOut,
  onReset,
  style,
}: {
  scale: number;
  onIn: () => void;
  onOut: () => void;
  onReset: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.controls, style]}>
      <Pressable accessibilityLabel="축소" onPress={onOut} disabled={scale <= MIN_ZOOM + 0.01} hitSlop={4} style={styles.btn}>
        <Text style={[styles.btnText, scale <= MIN_ZOOM + 0.01 && { opacity: 0.3 }]}>−</Text>
      </Pressable>
      <Pressable accessibilityLabel="원래 크기" onPress={onReset} hitSlop={4} style={styles.pct}>
        <Text style={styles.pctText}>{Math.round(scale * 100)}%</Text>
      </Pressable>
      <Pressable accessibilityLabel="확대" onPress={onIn} disabled={scale >= MAX_ZOOM - 0.01} hitSlop={4} style={styles.btn}>
        <Text style={[styles.btnText, scale >= MAX_ZOOM - 0.01 && { opacity: 0.3 }]}>+</Text>
      </Pressable>
    </View>
  );
}

/**
 * 안의 내용을 핀치로 확대하고 끌어서 옮길 수 있는 칸. 두 번 탭하면 확대/원래대로.
 * 내용이 칸보다 길면(사진 여러 장) 끌어서 위아래로 넘겨 볼 수 있어요.
 */
export function ZoomableView({ children, style, controlsStyle }: { children: ReactNode; style?: StyleProp<ViewStyle>; controlsStyle?: StyleProp<ViewStyle> }) {
  const zoom = useZoom();
  const { s, tx, ty } = zoom.view;
  return (
    <View style={[styles.frame, style]}>
      <GestureDetector gesture={zoom.navGesture}>
        <View
          style={StyleSheet.absoluteFill}
          collapsable={false}
          onLayout={(e) => zoom.setViewport({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
        >
          <View
            style={[styles.content, { transform: [{ translateX: tx }, { translateY: ty }, { scale: s }] }]}
            onLayout={(e) => zoom.setContent({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
          >
            {children}
          </View>
        </View>
      </GestureDetector>
      <ZoomControls scale={s} onIn={zoom.zoomIn} onOut={zoom.zoomOut} onReset={zoom.reset} style={[styles.corner, controlsStyle]} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden' },
  // 확대 기준점을 왼쪽 위로 (translate → scale 순서와 맞춤)
  content: { position: 'absolute', left: 0, top: 0, right: 0, transformOrigin: 'left top' },
  corner: { position: 'absolute', right: 8, bottom: 8 },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    overflow: 'hidden',
  },
  btn: { width: 40, height: 36, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
  pct: { paddingHorizontal: 6, height: 36, justifyContent: 'center' },
  pctText: { fontSize: 13, fontWeight: '700', color: '#334155', minWidth: 42, textAlign: 'center' },
});
