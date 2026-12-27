# 우리집 집안일 평가

가족(아빠·엄마·아들·딸)이 핸드폰으로 접속해 집안일을 평가하는 사이트. GitHub Pages + Firebase(무료 요금제).

## 사용법
- 아들·딸: 로그인 → "평가하기"에서 내 업무와 상대의 업무에 1~5점
- 아빠·엄마: "점수 주기"에서 아이들 평가를 보며 점수, "업무 관리"에서 업무 수정
- 결과 보기: 아이는 본인 결과, 부모는 두 아이 결과. 월별로 평가하면 연간 평균이 계산됨

## 1단계: GitHub Pages
1. https://github.com/new 에서 저장소 `family-chores` 생성 (Public, README 체크 안 함)
2. 이 폴더에서:
   ```
   git remote add origin https://github.com/<아이디>/family-chores.git
   git push -u origin main
   ```
3. 저장소 Settings → Pages → Branch `main` / `(root)` → Save

## 2단계: Firebase (가족끼리 점수 공유)
1. https://console.firebase.google.com → 프로젝트 만들기 (Google 애널리틱스는 꺼도 됨)
2. 빌드 → Authentication → 시작하기 → "이메일/비밀번호" 사용 설정
3. Authentication → Users → "사용자 추가"로 4개 생성 (비밀번호 6자 이상, 각자 다르게)
   - dad@family.example.com
   - mom@family.example.com
   - son@family.example.com
   - daughter@family.example.com
4. 빌드 → Firestore Database → 데이터베이스 만들기 (위치 asia-northeast3 서울, 프로덕션 모드)
5. Firestore → 규칙 탭에 `firestore.rules` 내용을 붙여넣고 게시
6. 프로젝트 설정 → 내 앱 → 웹(`</>`) 앱 추가 → 표시되는 `firebaseConfig` 값을 `firebase-config.js`에 입력
7. 커밋 후 push

비밀번호는 코드나 저장소에 적지 않는다.

## 내 컴퓨터에서 실행
`python -m http.server 8000` 후 http://localhost:8000 (파일을 더블클릭하면 동작하지 않음)
