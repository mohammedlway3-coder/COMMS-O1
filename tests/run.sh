#!/bin/sh
set -eu
node --check web/app.js
node --check server/signaling.js
node --test tests/smoke.test.js
g++ -std=c++17 -Wall -Wextra -pedantic native/core.cpp tests/native_core_test.cpp -o /tmp/comms-o1-native-test
/tmp/comms-o1-native-test
