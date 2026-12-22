import Toybox.Graphics;
import Toybox.Lang;
import Toybox.WatchUi;

const ROWS_SHOWN = 3;

// The finished order, and whether GodGlid has it
class ResultView extends WatchUi.View {
    private var _session as Session;
    private var _test as Knockout;
    private var _rows as Array<Array<Number>>;
    private var _first as Number = 1;

    function initialize(session as Session, test as Knockout) {
        View.initialize();
        _session = session;
        _test = test;
        _rows = test.standings();
    }

    function scroll(by as Number) as Void {
        var next = _first + by;
        if (next >= 1 && next + ROWS_SHOWN <= _rows.size()) {
            _first = next;
            WatchUi.requestUpdate();
        }
    }

    function onUpdate(dc as Dc) as Void {
        var w = dc.getWidth();
        var h = dc.getHeight();
        Draw.clear(dc);
        dc.setColor(DONE_COLOR, Graphics.COLOR_TRANSPARENT);
        dc.fillRectangle(0, 0, w, h * 36 / 100);
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.drawText(w / 2, h * 9 / 100, Graphics.FONT_XTINY, Draw.text(Rez.Strings.Winner), CENTER);
        Draw.pairName(dc, w / 2, h * 23 / 100, _test.names[_rows[0][0]], w * 65 / 100, true);

        for (var i = 0; i < ROWS_SHOWN && _first + i < _rows.size(); i++) {
            var row = _rows[_first + i];
            // A long name is cut, never the gap
            var gap = "  +" + row[1] + " cm";
            var name = (_first + i + 1) + ". " + _test.names[row[0]];
            var room = w * 84 / 100 - dc.getTextWidthInPixels(gap, Graphics.FONT_TINY);
            var line = Draw.shortened(dc, name, room, Graphics.FONT_TINY) + gap;
            dc.drawText(w / 2, h * (45 + i * 12) / 100, Graphics.FONT_TINY, line, CENTER);
        }

        if (_session.isSent()) {
            dc.setColor(DONE_COLOR, Graphics.COLOR_TRANSPARENT);
            Draw.small(dc, w / 2, h * 85 / 100, Draw.text(Rez.Strings.Sent), w * 60 / 100);
        } else {
            drawContact(dc, _session, h * 85 / 100, Draw.text(Rez.Strings.Sending));
        }
    }
}

class ResultDelegate extends WatchUi.BehaviorDelegate {
    private var _view as ResultView;

    function initialize(view as ResultView) {
        BehaviorDelegate.initialize();
        _view = view;
    }

    function onPreviousPage() as Boolean {
        _view.scroll(-1);
        return true;
    }

    function onNextPage() as Boolean {
        _view.scroll(1);
        return true;
    }

    function onSelect() as Boolean {
        openMenu();
        return true;
    }

    function onMenu() as Boolean {
        openMenu();
        return true;
    }
}
