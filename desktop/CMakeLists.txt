cmake_minimum_required(VERSION 3.21)
project(COMMSO1 LANGUAGES CXX)
set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
find_package(Qt6 REQUIRED COMPONENTS Widgets WebEngineWidgets WebChannel)
qt_standard_project_setup()
qt_add_executable(comms
  src/main.cpp src/bridge.cpp src/bridge.h
)
qt_add_resources(comms "web" PREFIX "/web" FILES ../web/index.html ../web/app.js ../web/style.css)
target_link_libraries(comms PRIVATE Qt6::Widgets Qt6::WebEngineWidgets Qt6::WebChannel)
