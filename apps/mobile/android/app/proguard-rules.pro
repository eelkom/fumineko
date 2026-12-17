# Glance는 위젯을 클래스로 구분한다. 모양이 같은 클래스를 합치거나 빌드마다 이름을 바꾸면 놓인 위젯이 다른 위젯으로 그려진다
-keep class * extends androidx.glance.appwidget.GlanceAppWidget
-keep class * extends androidx.glance.appwidget.GlanceAppWidgetReceiver

# Glance가 쓰는 WorkManager 2.7.1의 규칙은 클래스 이름만 지키고, 이름으로 불러 만들 때 쓰는 빈 생성자는 지키지 않는다.
# 빈 생성자가 지워지면 출시용 빌드가 켜지자마자 꺼진다
-keep class * extends androidx.room.RoomDatabase { <init>(); }
-keep class * extends androidx.work.InputMerger { <init>(); }
