import Toybox.Graphics;
import Toybox.Lang;
import Toybox.WatchUi;

// Shows the code that connects the watch to GodGlid on a phone
class PairView extends WatchUi.View {
    private var _session as Session;

    function initialize(session as Session) {
        View.initialize();
        _session = session;
    }

    function onUpdate(dc as Dc) as Void {
        var w = dc.getWidth();
        var h = dc.getHeight();
        Draw.clear(dc);
        Draw.small(dc, w / 2, h * 20 / 100, Draw.text(Rez.Strings.PairTitle), w * 65 / 100);

        var code = _session.code;
        if (code == null) {
            drawContact(dc, _session, h / 2, "...");
            return;
        }
        // Two groups of three are easier to read off and type
        var shown = code.substring(0, 3) + " " + code.substring(3, 6);
        Draw.fitted(dc, w / 2, h * 42 / 100, shown, w * 90 / 100, [Graphics.FONT_LARGE, Graphics.FONT_MEDIUM] as Array<FontDefinition>);
        dc.setColor(Graphics.COLOR_LT_GRAY, Graphics.COLOR_TRANSPARENT);
        dc.drawText(w / 2, h * 70 / 100, Graphics.FONT_XTINY, Draw.text(Rez.Strings.PairHint), CENTER);
    }
}

// Connected, with no test yet
class WaitView extends WatchUi.View {
    private var _session as Session;

    function initialize(session as Session) {
        View.initialize();
        _session = session;
    }

    function onUpdate(dc as Dc) as Void {
        var h = dc.getHeight();
        Draw.clear(dc);
        dc.setColor(DONE_COLOR, Graphics.COLOR_TRANSPARENT);
        dc.drawText(dc.getWidth() / 2, h * 30 / 100, Graphics.FONT_LARGE, Draw.text(Rez.Strings.WaitTitle), CENTER);
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.drawText(dc.getWidth() / 2, h * 53 / 100, Graphics.FONT_SMALL, Draw.text(Rez.Strings.WaitHint), CENTER);
        drawContact(dc, _session, h * 80 / 100, "");
    }
}

// Says what is missing when the watch cannot reach GodGlid, otherwise `fine`
function drawContact(dc as Dc, session as Session, y as Number, fine as String) as Void {
    var message = fine;
    if (session.contact == CONTACT_NO_PHONE) {
        message = Draw.text(Rez.Strings.NoPhone);
    } else if (session.contact == CONTACT_NO_SERVER) {
        message = Draw.text(Rez.Strings.NoServer);
    }
    dc.setColor(Graphics.COLOR_LT_GRAY, Graphics.COLOR_TRANSPARENT);
    Draw.small(dc, dc.getWidth() / 2, y, message, dc.getWidth() * 72 / 100);
}

class IdleDelegate extends WatchUi.BehaviorDelegate {
    function initialize() {
        BehaviorDelegate.initialize();
    }

    function onMenu() as Boolean {
        openMenu();
        return true;
    }

    function onSelect() as Boolean {
        getApp().getSession().sync(true);
        return true;
    }

    function onBack() as Boolean {
        var session = getApp().getSession();
        if (!session.paired) {
            session.cancelPairing();
            if (session.paired) {
                getApp().showCurrent(WatchUi.SLIDE_RIGHT);
                return true;
            }
        }
        return false;
    }
}

function openMenu() as Void {
    var session = getApp().getSession();
    var test = session.test;
    var menu = new WatchUi.Menu2({ :title => Rez.Strings.AppName });
    if (test != null && test.winners.size() > 0) {
        menu.addItem(new WatchUi.MenuItem(Rez.Strings.MenuUndo, null, :undo, null));
    }
    menu.addItem(new WatchUi.MenuItem(Rez.Strings.MenuFetch, null, :fetch, null));
    menu.addItem(new WatchUi.MenuItem(Rez.Strings.MenuPair, null, :pair, null));
    WatchUi.pushView(menu, new MenuDelegate(), WatchUi.SLIDE_UP);
}

class MenuDelegate extends WatchUi.Menu2InputDelegate {
    function initialize() {
        Menu2InputDelegate.initialize();
    }

    function onSelect(item as MenuItem) as Void {
        var session = getApp().getSession();
        var id = item.getId();
        WatchUi.popView(WatchUi.SLIDE_DOWN);
        if (id == :undo) {
            (session.test as Knockout).undo();
            session.duelsChanged(true);
        } else if (id == :fetch) {
            session.fetchNewTest();
        } else {
            session.startPairing();
        }
        getApp().showCurrent(WatchUi.SLIDE_IMMEDIATE);
    }
}
