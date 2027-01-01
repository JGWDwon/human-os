set -eu
mkdir -p build/qa
javac -encoding UTF-8 -cp "${JSON_JAR:?}" -d build/qa java/{Data,Legacy,Continuity,InkCheck,Records}.java tests/{Port,Parity,Interop,Check,LongRun}.java
for test in Check Interop Parity Port LongRun;do java -ea -cp "build/qa:$JSON_JAR" "kr.humanos.study.orbit36.$test" "$@";done
