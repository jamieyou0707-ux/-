import { Canvas, Fill, ImageFormat, Path, Skia, useCanvasRef, type SkPath } from '@shopify/react-native-skia';
import { useMemo, useRef, useState } from 'react';
import { Image } from 'expo-image';
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView, PointerType, usePanGesture } from 'react-native-gesture-handler';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors } from './ui';

type Point = { x: number; y: number };
type Stroke = { points: Point[]; color: string; width: number };

const PEN_COLORS = ['#0f172a', '#2563eb', '#dc2626', '#16a34a'];
const PEN_WIDTHS = [2, 4, 8];
const ERASER_WIDTH = 28;
const PAPER = '#ffffff';

export type HandwritingResult = { uri: string; width: number; height: number };
export type ProblemPicture = { key: string; uri: string; width?: number; height?: number };

function toPath(points: Point[]): SkPath {
  const path = Skia.PathBuilder.Make();
  if (points.length === 0) return path.build();
  path.moveTo(points[0].x, points[0].y);
  if (points.length === 1) {
    path.lineTo(points[0].x + 0.1, points[0].y + 0.1); // 점 찍기
    return path.build();
  }
  // 점 사이를 부드럽게 잇기 (중점 2차 곡선)
  for (let i = 1; i < points.length - 1; i++) {
    const mid = { x: (points[i].x + points[i + 1].x) / 2, y: (points[i].y + points[i + 1].y) / 2 };
    path.quadTo(points[i].x, points[i].y, mid.x, mid.y);
  }
  const last = points[points.length - 1];
  path.lineTo(last.x, last.y);
  return path.build();
}

function StrokePath({ stroke }: { stroke: Stroke }) {
  const path = useMemo(() => toPath(stroke.points), [stroke.points]);
  return (
    <Path path={path} color={stroke.color} style="stroke" strokeWidth={stroke.width} strokeCap="round" strokeJoin="round" />
  );
}

/**
 * 애플펜슬로 풀이를 쓰는 전체 화면 판. 저장하면 이미지(data URI)를 돌려줍니다.
 * 문제 사진이 있으면 화면을 둘로 나눠 문제를 보면서 쓸 수 있어요. (가로: 왼쪽 문제, 세로: 위 문제)
 */
export function HandwritingPad({
  visible,
  problems = [],
  onCancel,
  onDone,
}: {
  visible: boolean;
  problems?: ProblemPicture[];
  onCancel: () => void;
  onDone: (result: HandwritingResult) => void;
}) {
  const window = useWindowDimensions();
  const landscape = window.width >= window.height;
  const [showProblem, setShowProblem] = useState(problems.length > 0);
  const split = showProblem && problems.length > 0;
  const canvasRef = useCanvasRef();
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [redo, setRedo] = useState<Stroke[]>([]);
  const [current, setCurrent] = useState<Stroke | null>(null);
  const currentRef = useRef<Stroke | null>(null);
  const [color, setColor] = useState(PEN_COLORS[0]);
  const [width, setWidth] = useState(PEN_WIDTHS[1]);
  const [eraser, setEraser] = useState(false);
  const [pencilOnly, setPencilOnly] = useState(true);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [error, setError] = useState<string | null>(null);

  // 제스처 콜백에서 항상 최신 도구 상태를 읽도록 ref에 둡니다.
  const tool = useRef({ color, width, eraser, pencilOnly });
  tool.current = { color, width, eraser, pencilOnly };
  const allowed = (pointerType: PointerType) => !tool.current.pencilOnly || pointerType === PointerType.STYLUS;

  const pan = usePanGesture({
    runOnJS: true,
    minDistance: 0,
    maxPointers: 1,
    onBegin: (e) => {
      if (!allowed(e.pointerType)) return;
      const stroke: Stroke = {
        points: [{ x: e.x, y: e.y }],
        color: tool.current.eraser ? PAPER : tool.current.color,
        width: tool.current.eraser ? ERASER_WIDTH : tool.current.width,
      };
      currentRef.current = stroke;
      setCurrent(stroke);
    },
    onUpdate: (e) => {
      const stroke = currentRef.current;
      if (!stroke) return;
      const next = { ...stroke, points: [...stroke.points, { x: e.x, y: e.y }] };
      currentRef.current = next;
      setCurrent(next);
    },
    onFinalize: () => {
      const stroke = currentRef.current;
      currentRef.current = null;
      setCurrent(null);
      if (stroke) {
        setStrokes((s) => [...s, stroke]);
        setRedo([]);
      }
    },
  });

  function reset() {
    setStrokes([]);
    setRedo([]);
    setCurrent(null);
    setError(null);
  }

  function undo() {
    setStrokes((s) => {
      if (s.length === 0) return s;
      setRedo((r) => [...r, s[s.length - 1]]);
      return s.slice(0, -1);
    });
  }

  function redoLast() {
    setRedo((r) => {
      if (r.length === 0) return r;
      setStrokes((s) => [...s, r[r.length - 1]]);
      return r.slice(0, -1);
    });
  }

  function save() {
    if (strokes.length === 0) {
      setError('아직 쓴 내용이 없어요.');
      return;
    }
    try {
      const image = canvasRef.current?.makeImageSnapshot();
      if (!image) throw new Error('snapshot');
      const base64 = image.encodeToBase64(ImageFormat.PNG);
      onDone({ uri: `data:image/png;base64,${base64}`, width: image.width(), height: image.height() });
      reset();
    } catch {
      setError('손글씨를 저장하지 못했어요. 다시 시도해 주세요.');
    }
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" supportedOrientations={['portrait', 'landscape']} onRequestClose={onCancel}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
          <View style={styles.toolbar}>
            <ToolButton
              label="취소"
              onPress={() => {
                reset();
                onCancel();
              }}
            />
            <View style={styles.group}>
              {PEN_COLORS.map((c) => (
                <Pressable
                  key={c}
                  accessibilityLabel="펜 색"
                  onPress={() => {
                    setColor(c);
                    setEraser(false);
                  }}
                  style={[styles.color, { backgroundColor: c }, !eraser && color === c && styles.colorOn]}
                />
              ))}
              <View style={styles.divider} />
              {PEN_WIDTHS.map((w) => (
                <Pressable
                  key={w}
                  accessibilityLabel={`굵기 ${w}`}
                  onPress={() => {
                    setWidth(w);
                    setEraser(false);
                  }}
                  style={[styles.widthBtn, !eraser && width === w && styles.toolOn]}
                >
                  <View style={{ width: 22, height: w, borderRadius: w, backgroundColor: colors.text }} />
                </Pressable>
              ))}
              <View style={styles.divider} />
              <ToolButton label="지우개" on={eraser} onPress={() => setEraser((v) => !v)} />
              <ToolButton label="↶" a11y="되돌리기" onPress={undo} disabled={strokes.length === 0} />
              <ToolButton label="↷" a11y="다시 하기" onPress={redoLast} disabled={redo.length === 0} />
              <ToolButton label="모두 지우기" onPress={() => setStrokes([])} disabled={strokes.length === 0} />
            </View>
            <ToolButton label="저장" primary onPress={save} />
          </View>
          <View style={styles.subbar}>
            {problems.length > 0 ? (
              <Pressable onPress={() => setShowProblem((v) => !v)} hitSlop={6}>
                <Text style={[styles.subText, styles.subLink]}>{showProblem ? '📄 문제 숨기기' : '📄 문제 보면서 쓰기'}</Text>
              </Pressable>
            ) : null}
            <Pressable onPress={() => setPencilOnly((v) => !v)} hitSlop={6} style={{ flexShrink: 1 }}>
              <Text style={styles.subText}>
                {pencilOnly ? '✏️ 애플펜슬로만 쓰기 (손가락·손바닥은 무시)  —  눌러서 손가락도 쓰기' : '☝️ 손가락으로도 쓰기  —  눌러서 펜슬만 쓰기'}
              </Text>
            </Pressable>
            {error ? <Text style={styles.error}>{error}</Text> : null}
          </View>
          <View style={[styles.body, { flexDirection: landscape ? 'row' : 'column' }]}>
            {split ? (
              <ScrollView
                style={[styles.problemPane, landscape ? { width: '42%' } : { height: '40%' }]}
                contentContainerStyle={{ gap: 10, padding: 10 }}
              >
                {problems.map((p) => (
                  <Image
                    key={p.key}
                    source={{ uri: p.uri }}
                    style={[styles.problemImage, p.width && p.height ? { aspectRatio: p.width / p.height } : { height: 360 }]}
                    contentFit="contain"
                  />
                ))}
              </ScrollView>
            ) : null}
            <GestureDetector gesture={pan}>
              <View
                style={styles.paper}
                collapsable={false}
                onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
              >
                {size.width > 0 ? (
                  <Canvas ref={canvasRef} style={{ width: size.width, height: size.height }}>
                    <Fill color={PAPER} />
                    {strokes.map((s, i) => (
                      <StrokePath key={i} stroke={s} />
                    ))}
                    {current ? <StrokePath stroke={current} /> : null}
                  </Canvas>
                ) : null}
              </View>
            </GestureDetector>
          </View>
        </SafeAreaView>
      </GestureHandlerRootView>
    </Modal>
  );
}

function ToolButton({
  label,
  a11y,
  onPress,
  disabled,
  on,
  primary,
}: {
  label: string;
  a11y?: string;
  onPress: () => void;
  disabled?: boolean;
  on?: boolean;
  primary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.tool,
        on && styles.toolOn,
        primary && styles.toolPrimary,
        (pressed || disabled) && { opacity: 0.4 },
      ]}
    >
      <Text style={[styles.toolText, primary && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#e2e8f0' },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  group: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', flexShrink: 1, justifyContent: 'center' },
  color: { width: 28, height: 28, borderRadius: 14 },
  colorOn: { borderWidth: 3, borderColor: '#94a3b8' },
  widthBtn: { width: 40, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  divider: { width: 1, height: 24, backgroundColor: colors.border, marginHorizontal: 4 },
  tool: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  toolOn: { backgroundColor: '#dbeafe' },
  toolPrimary: { backgroundColor: colors.primary },
  toolText: { fontSize: 16, fontWeight: '600', color: colors.text },
  subbar: { paddingHorizontal: 16, paddingVertical: 6, flexDirection: 'row', gap: 16, alignItems: 'center' },
  subText: { fontSize: 13, color: colors.sub },
  error: { fontSize: 13, color: colors.danger },
  body: { flex: 1, gap: 8, margin: 12, marginTop: 0 },
  problemPane: { backgroundColor: '#f8fafc', borderRadius: 8 },
  problemImage: { width: '100%', borderRadius: 6, backgroundColor: '#fff' },
  subLink: { color: colors.primary, fontWeight: '700' },
  paper: { flex: 1, backgroundColor: PAPER, borderRadius: 8, overflow: 'hidden' },
});
