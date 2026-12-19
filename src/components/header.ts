import { colors } from './ui';

/**
 * 모든 화면의 위쪽 제목 줄 설정.
 * iOS 26부터는 제목 줄이 기본으로 투명해서 내용이 그 밑으로 들어가 흐리게 가려지고 눌리지 않아요.
 * 그래서 불투명한 제목 줄을 쓰고, 내용은 제목 줄 아래에서 시작하게 합니다.
 */
export const solidHeader = {
  headerTransparent: false,
  headerStyle: { backgroundColor: colors.bg },
  headerShadowVisible: false,
  scrollEdgeEffects: { top: 'hidden', bottom: 'hidden', left: 'hidden', right: 'hidden' },
  contentStyle: { backgroundColor: colors.bg },
} as const;
