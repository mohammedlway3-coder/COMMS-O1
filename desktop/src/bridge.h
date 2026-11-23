#pragma once
#include <QObject>
#include <QString>
class CommsBridge : public QObject {
    Q_OBJECT
public:
    explicit CommsBridge(QObject *parent = nullptr);
    Q_INVOKABLE QString version() const;
    Q_INVOKABLE void sendMessage(const QString &text);
signals:
    void messageReceived(const QString &text);
    void statusChanged(const QString &status);
};
