# 오답노트 iPad 앱 (SwiftUI + PencilKit + SwiftData)

틀린 문제를 사진으로 등록하고, 사진 위에 애플펜슬로 풀이를 쓰고, 과목별로 모아 보는 iPad 전용 앱의 뼈대입니다.

## 여는 방법
`OdapNote.swiftpm` 은 **App Playground** 형식이라 별도 설정 없이 열립니다.

- **Mac**: Xcode 15 이상에서 `OdapNote.swiftpm` 폴더를 열고, iPad 시뮬레이터나 연결한 iPad를 골라 실행
- **iPad**: 폴더를 iCloud Drive 등에 복사한 뒤 iPad의 **Swift Playgrounds** 앱에서 열어 바로 실행 (애플펜슬 테스트에 편함)

최소 버전: iPadOS 17 (SwiftData 사용)

## 구조
```
OdapNote.swiftpm/
├─ Package.swift            앱 설정 (iPad 전용, 카메라 권한 문구)
├─ App/OdapNoteApp.swift    앱 시작점, SwiftData 저장소 연결
├─ Models/
│  ├─ Subject.swift         과목 (이름, 색, 순서) + 기본 과목 5개 생성
│  └─ Problem.swift         문제 (사진, 썸네일, 펜 필기, 맞음/틀림, 단원, 메모)
├─ Views/
│  ├─ ContentView.swift     왼쪽 과목 목록 / 오른쪽 문제 목록 (분할 화면)
│  ├─ ProblemListView.swift 과목별 문제 격자, 맞음·틀림 필터, 등록 버튼
│  ├─ AddProblemView.swift  카메라 촬영 / 앨범 선택, 90° 회전, 과목·단원 지정
│  ├─ SolveView.swift       풀이 화면 (맞음/틀림 표시, 다시 풀기, 메모)
│  └─ SolveCanvas.swift     사진 위 PencilKit 캔버스
└─ Support/                 이미지 줄이기·회전, 색 변환
```

## 지금 되는 것
- 과목 추가, 순서 바꾸기, 삭제 (기본: 국어·수학·영어·과학·사회)
- 카메라로 찍거나 앨범에서 골라 문제 등록, 90° 회전
- 사진 위와 아래 여백에 펜으로 풀이 (펜·형광펜·지우개·되돌리기는 PencilKit 도구 막대)
- 기본은 애플펜슬로만 쓰기, 손가락 쓰기는 버튼으로 켜고 끔
- 가로/세로 회전해도 필기와 사진이 어긋나지 않게 기준 폭으로 저장
- 맞음/틀림/미풀이 표시와 필터, 단원·메모
- "다시 풀기": 필기를 지우고 미풀이로 되돌림

## 다음 할 일
- 사진 자르기 화면 (문제 부분만 남기기)
- 다시 풀기 때 이전 풀이를 지우지 않고 숨겼다가 비교하기
- 복습 알림, 오답 통계, PDF 내보내기
- iCloud 동기화 (SwiftData + CloudKit)
- 앱 아이콘, 번들 ID(`com.example.odapnote`)와 팀 설정 후 App Store 제출
