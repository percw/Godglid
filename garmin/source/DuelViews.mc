import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;
import Toybox.Timer;
import Toybox.WatchUi;

const GAP_STEP = 5;
const GAP_MAX = 500;

// One duel fills the screen: the upper half is one pair, the lower half the other.
// Tap the winner, or press UP or DOWN.
class DuelView extends WatchUi.View {
    private var _test as Knockout;
    private var _duel as Number;
    private var _pairs as Array<Number>;
    // 0 for the upper pair, 1 for the lower, -1 before the choice
    private var _chosen as Number = -1;
    private var _timer as Timer.Timer = new Timer.Timer();

    function initialize(test as Knockout) {
        View.initialize();
        _test = test;
        _duel = test.winners.size();
        _pairs = test.pairsIn(_duel);
    }

    function choose(side as Number) as Void {
        if (_chosen >= 0) {
            return;
        }
        _chosen = side;
        buzz(80);
        WatchUi.requestUpdate();
        // The winner is shown in green for a moment, so a wrong tap is noticed
        _timer.start(method(:askGap), 450, false);
    }

    function askGap() as Void {
        var view = new GapView(_test, _pairs[_chosen]);
        WatchUi.switchToView(view, new GapDelegate(view), WatchUi.SLIDE_LEFT);
    }

    function onHide() as Void {
        _timer.stop();
    }

    function onUpdate(dc as Dc) as Void {
        var w = dc.getWidth();
        var h = dc.getHeight();
        var band = dc.getFontHeight(Graphics.FONT_XTINY) + h * 3 / 100;
        var half = (h - band) / 2;
        Draw.clear(dc);
        drawPair(dc, 0, 0, half, UPPER_COLOR);
        drawPair(dc, 1, half + band, h - half - band, LOWER_COLOR);

        var round = _test.roundOf(_duel);
        var entrants = round.entrants.size();
        var title = entrants == 2 ? Draw.text(Rez.Strings.Final)
            : entrants == 4 ? Draw.text(Rez.Strings.Semifinal)
            : entrants == 8 ? Draw.text(Rez.Strings.Quarterfinal)
            : Draw.text(Rez.Strings.Round) + " " + round.number;
        if (round.duelCount() > 1) {
            title += "  " + (_duel - round.first + 1) + "/" + round.duelCount();
        }
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.drawText(w / 2, half + band / 2, Graphics.FONT_XTINY, title, CENTER);
    }

    private function drawPair(dc as Dc, side as Number, top as Number, height as Number, color as Number) as Void {
        var w = dc.getWidth();
        dc.setColor(_chosen == side ? DONE_COLOR : _chosen < 0 ? color : Graphics.COLOR_BLACK, Graphics.COLOR_TRANSPARENT);
        dc.fillRectangle(0, top, w, height);

        // The name sits by the middle of the screen, where a round screen is widest
        var upper = side == 0;
        var pair = _pairs[side];
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        Draw.pairName(dc, w / 2, top + height * (upper ? 62 : 38) / 100, _test.names[pair], w * 70 / 100, true);
        Draw.small(dc, w / 2, top + height * (upper ? 25 : 75) / 100, _test.notes[pair], w * 55 / 100);
        // Without a touch screen, the arrow tells which button picks this pair
        if (!System.getDeviceSettings().isTouchScreen) {
            Draw.arrow(dc, w * 9 / 100, top + height * (upper ? 80 : 20) / 100, w * 4 / 100, upper);
        }
    }
}

class DuelDelegate extends WatchUi.BehaviorDelegate {
    private var _view as DuelView;

    function initialize(view as DuelView) {
        BehaviorDelegate.initialize();
        _view = view;
    }

    function onTap(event as ClickEvent) as Boolean {
        _view.choose(event.getCoordinates()[1] < System.getDeviceSettings().screenHeight / 2 ? 0 : 1);
        return true;
    }

    // Only a tap or a button may choose a winner, never a sleeve brushing over the screen
    function onSwipe(event as SwipeEvent) as Boolean {
        return event.getDirection() != WatchUi.SWIPE_RIGHT;
    }

    function onPreviousPage() as Boolean {
        _view.choose(0);
        return true;
    }

    function onNextPage() as Boolean {
        _view.choose(1);
        return true;
    }

    function onMenu() as Boolean {
        openMenu();
        return true;
    }

    // Back takes away the previous duel. In the first duel it closes the app; the test stays on the watch.
    function onBack() as Boolean {
        var session = getApp().getSession();
        var test = session.test;
        if (test == null || test.winners.size() == 0) {
            return false;
        }
        test.undo();
        session.duelsChanged(true);
        getApp().showCurrent(WatchUi.SLIDE_RIGHT);
        return true;
    }
}

// How far ahead the winner was. Scroll to the distance, then confirm.
class GapView extends WatchUi.View {
    private var _test as Knockout;
    private var _winner as Number;
    private var _gap as Number = 0;

    function initialize(test as Knockout, winner as Number) {
        View.initialize();
        _test = test;
        _winner = winner;
    }

    function change(steps as Number) as Void {
        var next = _gap + steps * GAP_STEP;
        next = next < 0 ? 0 : next > GAP_MAX ? GAP_MAX : next;
        if (next != _gap) {
            _gap = next;
            buzz(15);
            WatchUi.requestUpdate();
        }
    }

    function confirm() as Void {
        _test.record(_winner, _gap);
        buzz(_test.isDone() ? 400 : 80);
        getApp().getSession().duelsChanged(false);
        getApp().showCurrent(WatchUi.SLIDE_LEFT);
    }

    // Where the confirm button starts on the screen
    static function buttonTop(height as Number) as Number {
        return height * 74 / 100;
    }

    function onUpdate(dc as Dc) as Void {
        var w = dc.getWidth();
        var h = dc.getHeight();
        Draw.clear(dc);
        Draw.pairName(dc, w / 2, h * 15 / 100, _test.names[_winner], w * 50 / 100, false);
        dc.setColor(Graphics.COLOR_LT_GRAY, Graphics.COLOR_TRANSPARENT);
        dc.drawText(w / 2, h * 28 / 100, Graphics.FONT_XTINY, Draw.text(Rez.Strings.WonBy), CENTER);

        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.drawText(w / 2, h * 50 / 100, Graphics.FONT_NUMBER_HOT, _gap.toString(), CENTER);
        dc.drawText(w * 88 / 100, h * 50 / 100, Graphics.FONT_XTINY, "cm", CENTER);

        // Arrows by the UP and DOWN buttons, which also show that the number scrolls
        Draw.arrow(dc, w * 11 / 100, h * 45 / 100, w * 4 / 100, true);
        if (_gap > 0) {
            Draw.arrow(dc, w * 11 / 100, h * 55 / 100, w * 4 / 100, false);
        }

        var last = _test.winners.size() + 1 == _test.duelCount();
        var top = buttonTop(h);
        dc.setColor(DONE_COLOR, Graphics.COLOR_TRANSPARENT);
        dc.fillRectangle(0, top, w, h - top);
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.drawText(w / 2, top + (h - top) * 42 / 100, Graphics.FONT_SMALL, Draw.text(last ? Rez.Strings.Finish : Rez.Strings.Next), CENTER);
    }
}

class GapDelegate extends WatchUi.BehaviorDelegate {
    private var _view as GapView;
    private var _dragY as Number = 0;
    private var _dragged as Boolean = false;

    function initialize(view as GapView) {
        BehaviorDelegate.initialize();
        _view = view;
    }

    // Dragging up gives more centimetres, like turning a wheel. Watches older than API level 3.3,
    // such as the fenix 5, never call this; there the buttons change the number.
    function onDrag(event as DragEvent) as Boolean {
        var y = event.getCoordinates()[1];
        if (event.getType() == WatchUi.DRAG_TYPE_START) {
            _dragY = y;
            _dragged = true;
            return true;
        }
        var step = System.getDeviceSettings().screenHeight / 24;
        var steps = (_dragY - y) / step;
        if (steps != 0) {
            _view.change(steps);
            _dragY -= steps * step;
        }
        return true;
    }

    function onSwipe(event as SwipeEvent) as Boolean {
        var direction = event.getDirection();
        if (direction == WatchUi.SWIPE_RIGHT) {
            return false;
        }
        // A drag has already changed the number
        if (!_dragged && direction != WatchUi.SWIPE_LEFT) {
            _view.change(direction == WatchUi.SWIPE_UP ? 1 : -1);
        }
        _dragged = false;
        return true;
    }

    function onTap(event as ClickEvent) as Boolean {
        if (event.getCoordinates()[1] >= GapView.buttonTop(System.getDeviceSettings().screenHeight)) {
            _view.confirm();
        }
        return true;
    }

    function onKey(event as KeyEvent) as Boolean {
        if (event.getKey() == WatchUi.KEY_ENTER) {
            _view.confirm();
            return true;
        }
        return false;
    }

    function onPreviousPage() as Boolean {
        _view.change(1);
        return true;
    }

    function onNextPage() as Boolean {
        _view.change(-1);
        return true;
    }

    // Back to the same duel, to pick the other pair
    function onBack() as Boolean {
        getApp().showCurrent(WatchUi.SLIDE_RIGHT);
        return true;
    }
}
