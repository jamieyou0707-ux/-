import {
  BlendMode,
  Canvas,
  Fill,
  Group,
  Image as SkiaImage,
  ImageFormat,
  PaintStyle,
  Path,
  Skia,
  StrokeCap,
  StrokeJoin,
  type SkCanvas,
  type SkImage,
  type SkPath,
} from '@shopify/react-native-skia';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Image } from 'expo-image';
import { Modal, PixelRatio, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  PointerType,
  usePanGesture,
  useSimultaneousGestures,
} from 'react-native-gesture-handler';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors } from './ui';
import { useZoom, ZoomableView, ZoomControls } from './Zoom';

type Point = { x: number; y: number };
type Stroke = { points: Point[]; color: string; width: number; erase?: boolean };
/** over: 문제 사진 위에 바로 쓰기, separate: 문제 옆(위) 빈 종이에 따로 쓰기 */
export type WriteMode = 'over' | 'separate';
type Loaded = { image: SkImage; width: number; height: number };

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
    <Path
      path={path}
      color={stroke.erase ? '#000' : stroke.color}
      blendMode={stroke.erase ? 'clear' : undefined}
      style="stroke"
      strokeWidth={stroke.width}
      strokeCap="round"
      strokeJoin="round"
    />
  );
}

/** 문제 사진들을 width 너비에 맞춰 위아래로 붙여 놓은 자리 */
function stackLayout(images: Loaded[], width: number) {
  let y = 0;
  const rects = images.map((img) => {
    const h = (width * img.height) / img.width;
    const r = { x: 0, y, width, height: h };
    y += h;
    return r;
  });
  return { rects, height: y };
}

/** 손글씨만 한 겹(layer)에 그려서 지우개가 사진은 건드리지 않고 글씨만 지워요. */
function drawStrokes(canvas: SkCanvas, strokes: Stroke[]) {
  canvas.saveLayer();
  for (const stroke of strokes) {
    const paint = Skia.Paint();
    paint.setAntiAlias(true);
    paint.setColor(Skia.Color(stroke.color));
    if (stroke.erase) paint.setBlendMode(BlendMode.Clear);
    paint.setStyle(PaintStyle.Stroke);
    paint.setStrokeWidth(stroke.width);
    paint.setStrokeCap(StrokeCap.Round);
    paint.setStrokeJoin(StrokeJoin.Round);
    canvas.drawPath(toPath(stroke.points), paint);
  }
  canvas.restore();
}

function drawImages(
  canvas: SkCanvas,
  images: Loaded[],
  rects: { x: number; y: number; width: number; height: number }[],
) {
  const paint = Skia.Paint();
  images.forEach((img, i) => {
    canvas.drawImageRect(
      img.image,
      Skia.XYWHRect(0, 0, img.width, img.height),
      Skia.XYWHRect(rects[i].x, rects[i].y, rects[i].width, rects[i].height),
      paint,
    );
  });
}

/** 쓴 글씨의 가장 아래 위치 (따로 쓰기에서 아래 빈 공간을 잘라 문제와 딱 붙게) */
function inkBottom(strokes: Stroke[]) {
  let max = 0;
  for (const s of strokes) if (!s.erase) for (const p of s.points) max = Math.max(max, p.y + s.width);
  return max;
}

/** 쓴 글씨의 가장 위 위치 (따로 쓰기에서 위 빈 공간도 잘라 문제와 딱 붙게) */
function inkTop(strokes: Stroke[]) {
  let min = Infinity;
  for (const s of strokes) if (!s.erase) for (const p of s.points) min = Math.min(min, p.y - s.width);
  return Number.isFinite(min) ? Math.max(0, min) : 0;
}

/**
 * 저장할 그림을 원래 크기(확대 전)로 그립니다. 화면 확대 상태와 상관없이 같은 결과가 나와요.
 * - over: 문제 사진 위에 쓴 글씨를 합친 그림
 * - separate: 위에 문제 사진, 바로 아래에 풀이를 딱 붙인 한 장 (풀이 아래 빈 곳은 잘라 냄)
 */
function renderResult(mode: WriteMode, strokes: Stroke[], images: Loaded[], width: number, height: number) {
  const ratio = Math.min(2, Math.max(1, PixelRatio.get()));
  const { rects, height: stackH } = stackLayout(images, width);
  const GAP = 12;
  const top = mode === 'separate' ? Math.max(0, inkTop(strokes) - 24) : 0;
  const inkH = mode === 'separate' ? Math.max(120, Math.min(height, inkBottom(strokes) + 24) - top) : 0;
  const total =
    mode === 'over'
      ? Math.min(Math.max(height, stackH), Math.max(stackH, inkBottom(strokes) + 24))
      : images.length > 0
        ? stackH + GAP + inkH
        : inkH;
  const surface = Skia.Surface.Make(Math.round(width * ratio), Math.round(total * ratio));
  if (!surface) throw new Error('surface');
  const canvas = surface.getCanvas();
  canvas.drawColor(Skia.Color(PAPER));
  canvas.scale(ratio, ratio);
  drawImages(canvas, images, rects);
  if (mode === 'separate' && images.length > 0) {
    // 문제와 풀이 사이 구분선
    const line = Skia.Paint();
    line.setColor(Skia.Color('#cbd5e1'));
    line.setStrokeWidth(1);
    canvas.drawLine(0, stackH + GAP / 2, width, stackH + GAP / 2, line);
    canvas.translate(0, stackH + GAP);
  }
  canvas.translate(0, -top);
  drawStrokes(canvas, strokes);
  surface.flush();
  return surface.makeImageSnapshot();
}

/** 문제 사진을 그리기 엔진 그림으로 불러옵니다. 못 불러온 사진은 빼요. */
async function loadImages(problems: ProblemPicture[]): Promise<Loaded[]> {
  const out: Loaded[] = [];
  for (const p of problems) {
    try {
      const data = await Skia.Data.fromURI(p.uri);
      const image = Skia.Image.MakeImageFromEncoded(data);
      if (image) out.push({ image, width: image.width(), height: image.height() });
    } catch {
      // 건너뜀
    }
  }
  return out;
}

/**
 * 애플펜슬로 풀이를 쓰는 전체 화면 판. 문제 1 : 풀이 2 비율로 나눠 보여 주고, 두 칸 모두 확대할 수 있어요.
 * 펜슬만 쓰기일 때: 펜슬=쓰기, 손가락=끌어서 옮기기·두 손가락 벌려 확대.
 * 손가락도 쓰기일 때: 한 손가락=쓰기, 두 손가락=옮기기·확대. 저장하면 이미지(data URI)를 돌려줍니다.
 * 문제 사진이 있으면 처음에 '문제 사진 위에 쓰기'와 '따로 쓰기' 중에 고릅니다.
 * 따로 쓰기는 화면을 문제 1 : 풀이 2로 나누고(가로: 왼쪽 문제, 세로: 위 문제), 저장할 때 문제와 풀이를 한 장으로 붙여요.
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
  const [mode, setMode] = useState<WriteMode | null>(problems.length > 0 ? null : 'separate');
  const [loaded, setLoaded] = useState<Loaded[] | null>(problems.length > 0 ? null : []);
  const [showProblem, setShowProblem] = useState(problems.length > 0);
  const split = mode === 'separate' && showProblem && problems.length > 0;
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
  const zoom = useZoom({
    doubleTap: false,
    canPan: (pointerType, pointers) => (tool.current.pencilOnly ? pointerType !== PointerType.STYLUS : pointers >= 2),
  });

  const pan = usePanGesture({
    runOnJS: true,
    minDistance: 0,
    maxPointers: 1,
    onBegin: (e) => {
      if (!allowed(e.pointerType)) return;
      const stroke: Stroke = {
        points: [zoom.toContent(e.x, e.y)],
        color: tool.current.color,
        width: tool.current.eraser ? ERASER_WIDTH : tool.current.width,
        erase: tool.current.eraser,
      };
      currentRef.current = stroke;
      setCurrent(stroke);
    },
    onUpdate: (e) => {
      const stroke = currentRef.current;
      if (!stroke) return;
      const next = { ...stroke, points: [...stroke.points, zoom.toContent(e.x, e.y)] };
      currentRef.current = next;
      setCurrent(next);
    },
    onFinalize: (e) => {
      const stroke = currentRef.current;
      currentRef.current = null;
      setCurrent(null);
      // 두 번째 손가락이 닿아 확대로 바뀌면 방금 선은 버립니다.
      if (stroke && !e.canceled) {
        setStrokes((s) => [...s, stroke]);
        setRedo([]);
      }
    },
  });
  const gestures = useSimultaneousGestures(pan, zoom.navGesture);

  // 문제 사진을 미리 불러 둡니다 (사진 위에 쓰기 화면, 저장할 때 붙이기에 씀)
  const problemKey = problems.map((p) => p.uri).join('|');
  useEffect(() => {
    if (problems.length === 0) return;
    let alive = true;
    loadImages(problems).then((imgs) => alive && setLoaded(imgs));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [problemKey]);

  // 사진 위에 쓰기: 사진이 화면보다 길면 끌어서 아래까지 볼 수 있게 종이 크기를 사진 높이에 맞춰요.
  const overLayout = useMemo(
    () => (mode === 'over' && loaded && size.width > 0 ? stackLayout(loaded, size.width) : null),
    [mode, loaded, size.width],
  );
  useEffect(() => {
    zoom.setContent(overLayout ? { width: size.width, height: Math.max(size.height, overLayout.height) } : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overLayout, size.height]);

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
    if (problems.length > 0 && loaded === null) {
      setError('문제 사진을 불러오는 중이에요. 잠시 뒤 다시 눌러 주세요.');
      return;
    }
    try {
      const image = renderResult(mode ?? 'separate', strokes, loaded ?? [], size.width, size.height);
      const base64 = image.encodeToBase64(ImageFormat.JPEG, 90);
      onDone({ uri: `data:image/jpeg;base64,${base64}`, width: image.width(), height: image.height() });
      reset();
    } catch {
      setError('손글씨를 저장하지 못했어요. 다시 시도해 주세요.');
    }
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      supportedOrientations={['portrait', 'landscape']}
      onRequestClose={onCancel}
    >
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
            {mode === null ? (
              <Text style={styles.chooseTitle}>풀이를 어디에 쓸까요?</Text>
            ) : (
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
            )}
            {mode === null ? <View style={{ width: 60 }} /> : <ToolButton label="저장" primary onPress={save} />}
          </View>
          {mode === null ? (
            <View style={styles.chooser}>
              <ChoiceCard
                emoji="🖍️"
                title="문제 사진 위에 쓰기"
                desc="문제 사진에 바로 밑줄 긋고 풀이를 써요. 사진과 글씨가 한 장으로 저장돼요."
                onPress={() => setMode('over')}
              />
              <ChoiceCard
                emoji="📝"
                title="따로 쓰기"
                desc="문제를 보면서 빈 종이에 써요. 저장하면 문제 바로 아래에 풀이가 딱 붙은 한 장이 돼요."
                onPress={() => setMode('separate')}
              />
            </View>
          ) : (
            <>
              <View style={styles.subbar}>
                {problems.length > 0 ? (
                  <Pressable onPress={() => setMode(mode === 'over' ? 'separate' : 'over')} hitSlop={6}>
                    <Text style={[styles.subText, styles.subLink]}>
                      {mode === 'over' ? '📝 따로 쓰기로' : '🖍️ 사진 위에 쓰기로'}
                    </Text>
                  </Pressable>
                ) : null}
                {mode === 'separate' && problems.length > 0 ? (
                  <Pressable onPress={() => setShowProblem((v) => !v)} hitSlop={6}>
                    <Text style={[styles.subText, styles.subLink]}>
                      {showProblem ? '📄 문제 숨기기' : '📄 문제 보면서 쓰기'}
                    </Text>
                  </Pressable>
                ) : null}
                <Pressable onPress={() => setPencilOnly((v) => !v)} hitSlop={6} style={{ flexShrink: 1 }}>
                  <Text style={styles.subText}>
                    {pencilOnly
                      ? '✏️ 펜슬로 쓰기 · 손가락으로 옮기고 두 손가락으로 확대  —  눌러서 손가락으로도 쓰기'
                      : '☝️ 한 손가락으로 쓰기 · 두 손가락으로 옮기고 확대  —  눌러서 펜슬만 쓰기'}
                  </Text>
                </Pressable>
                {error ? <Text style={styles.error}>{error}</Text> : null}
              </View>
              <View style={[styles.body, { flexDirection: landscape ? 'row' : 'column' }]}>
                {split ? (
                  <ZoomableView style={[styles.problemPane, { flex: 1 }]}>
                    <View style={{ gap: 10, padding: 10 }}>
                      {problems.map((p) => (
                        <Image
                          key={p.key}
                          source={{ uri: p.uri }}
                          style={[
                            styles.problemImage,
                            p.width && p.height ? { aspectRatio: p.width / p.height } : { height: 360 },
                          ]}
                          contentFit="contain"
                        />
                      ))}
                    </View>
                  </ZoomableView>
                ) : null}
                <View style={[styles.paper, { flex: 2 }]}>
                  <GestureDetector gesture={gestures}>
                    <View
                      style={StyleSheet.absoluteFill}
                      collapsable={false}
                      onLayout={(e) => {
                        const next = { width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height };
                        setSize(next);
                        zoom.setViewport(next);
                      }}
                    >
                      {size.width > 0 ? (
                        <Canvas style={{ width: size.width, height: size.height }}>
                          <Fill color={PAPER} />
                          <Group
                            transform={[
                              { translateX: zoom.view.tx },
                              { translateY: zoom.view.ty },
                              { scale: zoom.view.s },
                            ]}
                          >
                            {overLayout && loaded
                              ? loaded.map((img, i) => (
                                  <SkiaImage key={i} image={img.image} fit="fill" {...overLayout.rects[i]} />
                                ))
                              : null}
                            {/* 글씨만 한 겹에: 지우개가 사진은 지우지 않아요 */}
                            <Group layer>
                              {strokes.map((s, i) => (
                                <StrokePath key={i} stroke={s} />
                              ))}
                              {current ? <StrokePath stroke={current} /> : null}
                            </Group>
                          </Group>
                        </Canvas>
                      ) : null}
                    </View>
                  </GestureDetector>
                  <ZoomControls
                    scale={zoom.view.s}
                    onIn={zoom.zoomIn}
                    onOut={zoom.zoomOut}
                    onReset={zoom.reset}
                    style={styles.paperZoom}
                  />
                  {mode === 'over' && loaded === null ? (
                    <Text style={styles.loading}>문제 사진 불러오는 중…</Text>
                  ) : null}
                </View>
              </View>
            </>
          )}
        </SafeAreaView>
      </GestureHandlerRootView>
    </Modal>
  );
}

function ChoiceCard({
  emoji,
  title,
  desc,
  onPress,
}: {
  emoji: string;
  title: string;
  desc: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.choice, pressed && { opacity: 0.7 }]}
    >
      <Text style={{ fontSize: 44 }}>{emoji}</Text>
      <Text style={styles.choiceTitle}>{title}</Text>
      <Text style={styles.choiceDesc}>{desc}</Text>
    </Pressable>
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
  group: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
    flexShrink: 1,
    justifyContent: 'center',
  },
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
  paper: { backgroundColor: PAPER, borderRadius: 8, overflow: 'hidden' },
  chooseTitle: { fontSize: 17, fontWeight: '800', color: colors.text },
  chooser: {
    flex: 1,
    alignContent: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 20,
    padding: 24,
    alignItems: 'stretch',
    justifyContent: 'center',
  },
  choice: {
    width: 320,
    maxWidth: '100%',
    padding: 24,
    gap: 10,
    borderRadius: 18,
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#bfdbfe',
    alignItems: 'center',
  },
  choiceTitle: { fontSize: 20, fontWeight: '800', color: colors.text },
  choiceDesc: { fontSize: 15, color: colors.sub, textAlign: 'center', lineHeight: 22 },
  loading: { position: 'absolute', top: 12, alignSelf: 'center', fontSize: 14, color: colors.sub },
  paperZoom: { position: 'absolute', right: 8, bottom: 8 },
});
