import Toybox.Application;
import Toybox.Attention;
import Toybox.Lang;
import Toybox.Timer;
import Toybox.WatchUi;

const TICK_MS = 5000;

class GodGlidApp extends Application.AppBase {
    private var _session as Session?;
    private var _timer as Timer.Timer?;
    // True while the watch shows a screen where a new test may appear
    private var _idle as Boolean = true;

    function initialize() {
        AppBase.initialize();
    }

    function getSession() as Session {
        if (_session == null) {
            _session = new Session(method(:onSessionChange));
        }
        return _session as Session;
    }

    function getInitialView() as [Views] or [Views, InputDelegates] {
        var timer = new Timer.Timer();
        timer.start(method(:onTick), TICK_MS, true);
        _timer = timer;
        getSession().sync(true);
        return currentScreen();
    }

    function onStop(state as Dictionary?) as Void {
        if (_timer != null) {
            (_timer as Timer.Timer).stop();
        }
    }

    function onTick() as Void {
        getSession().sync(_idle);
    }

    // The screen that fits the test right now
    function currentScreen() as [Views, InputDelegates] {
        var session = getSession();
        var test = session.test;
        _idle = !session.paired || test == null || test.isDone();
        if (!session.paired) {
            return [new PairView(session), new IdleDelegate()];
        }
        if (test == null) {
            return [new WaitView(session), new IdleDelegate()];
        }
        if (test.isDone()) {
            var view = new ResultView(session, test);
            return [view, new ResultDelegate(view)];
        }
        var duel = new DuelView(test);
        return [duel, new DuelDelegate(duel)];
    }

    function showCurrent(slide as WatchUi.SlideType) as Void {
        var screen = currentScreen();
        WatchUi.switchToView(screen[0], screen[1], slide);
    }

    function onSessionChange(newTest as Boolean) as Void {
        var session = getSession();
        var wasIdle = _idle;
        if (newTest) {
            buzz(400);
        }
        // Pairing and new tests change the screen. A duel under way is left alone.
        if (newTest || (wasIdle && session.paired && WatchUi.getCurrentView()[0] instanceof PairView)) {
            showCurrent(WatchUi.SLIDE_LEFT);
        } else {
            WatchUi.requestUpdate();
        }
    }
}

function getApp() as GodGlidApp {
    return Application.getApp() as GodGlidApp;
}

function buzz(ms as Number) as Void {
    if (Attention has :vibrate) {
        Attention.vibrate([new Attention.VibeProfile(75, ms)] as Array<Attention.VibeProfile>);
    }
}
