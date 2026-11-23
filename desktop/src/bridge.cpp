#include "bridge.h"
#include <QDebug>
CommsBridge::CommsBridge(QObject *parent) : QObject(parent) {}
QString CommsBridge::version() const { return "COMMS-O1 native bridge 0.1"; }
void CommsBridge::sendMessage(const QString &text) {
    if (text.trimmed().isEmpty()) return;
    // Networking will be implemented in the isolated transport module.
    qDebug() << "Message submitted to core interface:" << text.size() << "characters";
    emit statusChanged("Transport not configured yet");
}
