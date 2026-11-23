#include <QApplication>
#include <QWebEngineView>
#include <QWebChannel>
#include <QUrl>
#include "bridge.h"
int main(int argc, char **argv) {
    QApplication app(argc, argv);
    QApplication::setApplicationName("COMMS-O1");
    QWebEngineView view;
    auto *channel = new QWebChannel(&view);
    auto *bridge = new CommsBridge(&view);
    channel->registerObject("comms", bridge);
    view.page()->setWebChannel(channel);
    view.setUrl(QUrl("qrc:/web/../web/index.html"));
    view.resize(1100, 760);
    view.setMinimumSize(720, 480);
    view.show();
    return app.exec();
}
