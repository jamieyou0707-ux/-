import { decode } from 'base64-arraybuffer';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { supabase } from './supabase';

export const BUCKET = 'note-images';
/** 긴 변을 이 크기로 줄여 올립니다 (글씨는 또렷하고 용량은 작게) */
const MAX_SIDE = 1800;
/** 세로로 아주 긴 그림의 최대 높이 */
const MAX_TALL = 4800;

export type PickedImage = { uri: string; width: number; height: number };

/** 카메라나 앨범에서 사진을 고릅니다. 취소하면 빈 배열. */
export async function pickImages(source: 'camera' | 'library'): Promise<PickedImage[]> {
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('카메라 권한이 없어요. 설정 앱에서 카메라를 허용해 주세요.');
    const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
    return res.canceled ? [] : res.assets.map(({ uri, width, height }) => ({ uri, width, height }));
  }
  if (Platform.OS !== 'web') {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) throw new Error('사진 보관함 권한이 없어요. 설정 앱에서 사진 접근을 허용해 주세요.');
  }
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: 10,
    quality: 1,
  });
  return res.canceled ? [] : res.assets.map(({ uri, width, height }) => ({ uri, width, height }));
}

function randomId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

/** 사진을 줄여서 저장소에 올리고, 저장소 안 경로를 돌려줍니다. */
export async function uploadImage(userId: string, noteId: string, image: PickedImage): Promise<string> {
  let ctx = ImageManipulator.manipulate(image.uri);
  // 문제+풀이를 붙인 손글씨처럼 아주 긴 그림은 세로를 더 허용해 글씨가 뭉개지지 않게 해요.
  const maxH = image.height > image.width * 1.6 ? MAX_TALL : MAX_SIDE;
  const k = Math.min(1, MAX_SIDE / image.width, maxH / image.height);
  if (k < 1) ctx = ctx.resize({ width: Math.round(image.width * k) });
  const rendered = await ctx.renderAsync();
  const saved = await rendered.saveAsync({ compress: 0.75, format: SaveFormat.JPEG, base64: true });
  if (!saved.base64) throw new Error('사진을 변환하지 못했어요.');

  const path = `${userId}/${noteId}/${randomId()}.jpg`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, decode(saved.base64), { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
  return path;
}

/** 비공개 사진을 잠깐 볼 수 있는 주소 (1시간) */
export async function signedUrls(paths: string[]): Promise<Record<string, string>> {
  if (paths.length === 0) return {};
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 60 * 60);
  if (error) throw error;
  const map: Record<string, string> = {};
  for (const item of data ?? []) if (item.path && item.signedUrl) map[item.path] = item.signedUrl;
  return map;
}

export async function removeFiles(paths: string[]) {
  if (paths.length === 0) return;
  const { error } = await supabase.storage.from(BUCKET).remove(paths);
  if (error) throw error;
}

/** 내 폴더(<userId>/<noteId>/파일)의 모든 사진 파일을 지웁니다. 회원 탈퇴용. */
export async function removeAllMyFiles(userId: string) {
  const bucket = supabase.storage.from(BUCKET);
  const { data: folders, error } = await bucket.list(userId, { limit: 1000 });
  if (error) throw error;
  for (const folder of folders ?? []) {
    const prefix = `${userId}/${folder.name}`;
    // 폴더 안 파일 목록 (폴더가 아니라 파일이면 바로 지움)
    const { data: files, error: e2 } = await bucket.list(prefix, { limit: 1000 });
    if (e2) throw e2;
    const paths = (files ?? []).length > 0 ? files!.map((f) => `${prefix}/${f.name}`) : [prefix];
    await removeFiles(paths);
  }
}
