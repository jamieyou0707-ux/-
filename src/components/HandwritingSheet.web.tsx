import { WithSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
import type { ComponentProps, ComponentType } from 'react';
import { ActivityIndicator, Modal, View } from 'react-native';

import type { HandwritingPad } from './HandwritingPad';

type Props = ComponentProps<typeof HandwritingPad>;

/**
 * 웹에서는 손글씨 그리기 엔진(CanvasKit)을 먼저 내려받은 뒤 손글씨 판을 엽니다.
 * 처음 한 번만 받고, 그 뒤로는 바로 열려요. (public/canvaskit.wasm, npm 설치 때 자동 복사)
 */
export function HandwritingSheet(props: Props) {
  return (
    <WithSkiaWeb
      opts={{ locateFile: (file: string) => `/${file}` }}
      getComponent={async (): Promise<{ default: ComponentType<Props> }> => {
        const { HandwritingPad: Pad } = await import('./HandwritingPad');
        return { default: Pad };
      }}
      componentProps={props}
      fallback={
        <Modal visible={props.visible} animationType="fade">
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' }}>
            <ActivityIndicator size="large" />
          </View>
        </Modal>
      }
    />
  );
}
