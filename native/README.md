# Human OS Android

JDK 21, Android SDK 35, Build Tools 35, Bash, zip, unzip이 필요합니다. 이 디렉터리에서 실행합니다.

- ANDROID_JAR는 SDK의 platforms/android-35/android.jar, BT는 build-tools/35.0.0 디렉터리로 지정합니다.
- 정식 빌드는 기존 서명키 파일 경로 KEYSTORE와 비밀번호 STOREPASS를 외부에서 주입하고 `bash build.sh`를 실행합니다. 결과는 build/HumanOS.apk입니다. 공개 저장소에는 키를 넣지 마세요. 다른 키로 서명한 파일은 공식 업데이트로 설치할 수 없습니다.
- org.json 20240303 JAR 경로를 JSON_JAR로 지정하고 `bash verify.sh`를 실행합니다. 호환성 확인은 이후 `node tests/compat.mjs ..`로 진행합니다. 개인 백업은 로컬에서만 테스트하세요.
- 배포 시 versionCode를 올리고 versionName, 앱 표시, guide와 docs의 변경분을 맞춥니다. assets.sha256을 갱신하고 공개용 assets만으로 빌드한 서명본과 SHA-256 파일을 dist에 추가합니다. 워크플로의 버전과 설치 링크도 함께 수정합니다.
- GitHub Actions는 미리 서명한 APK를 검증해 배포합니다. 기존 다운로드 도구와의 호환을 위해 Actions 압축 파일 안에서만 app-debug.apk 이름을 사용합니다.
