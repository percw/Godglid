import Toybox.Graphics;
import Toybox.Lang;
import Toybox.WatchUi;

// These colours exist on both the 64-colour and the AMOLED screens
const UPPER_COLOR = 0x0055AA;
const LOWER_COLOR = 0xAA5500;
const DONE_COLOR = 0x00AA55;
const CENTER = Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER;

module Draw {
    function text(id as ResourceId) as String {
        return WatchUi.loadResource(id) as String;
    }

    function clear(dc as Dc) as Void {
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK);
        dc.clear();
    }

    // The largest font the text fits in. The last font is used, and the text cut, when none fits.
    function fitted(dc as Dc, x as Number, y as Number, value as String, width as Number, fonts as Array<FontDefinition>) as Void {
        var font = fonts[fonts.size() - 1];
        for (var i = 0; i < fonts.size(); i++) {
            if (dc.getTextWidthInPixels(value, fonts[i]) <= width) {
                font = fonts[i];
                break;
            }
        }
        dc.drawText(x, y, font, shortened(dc, value, width, font), CENTER);
    }

    function shortened(dc as Dc, value as String, width as Number, font as FontDefinition) as String {
        while (value.length() > 2 && dc.getTextWidthInPixels(value, font) > width) {
            value = value.substring(0, value.length() - 1) as String;
        }
        return value;
    }

    // The number of a pair. Plain numbers get the watch's big digits.
    function pairName(dc as Dc, x as Number, y as Number, name as String, width as Number, big as Boolean) as Void {
        var fonts = [Graphics.FONT_LARGE, Graphics.FONT_MEDIUM, Graphics.FONT_SMALL, Graphics.FONT_TINY, Graphics.FONT_XTINY] as Array<FontDefinition>;
        if (big && isDigits(name)) {
            fonts = ([Graphics.FONT_NUMBER_MEDIUM, Graphics.FONT_NUMBER_MILD] as Array<FontDefinition>).addAll(fonts) as Array<FontDefinition>;
        }
        var split = big && dc.getTextWidthInPixels(name, Graphics.FONT_SMALL) > width ? middleSpace(name) : 0;
        if (split == 0) {
            fitted(dc, x, y, name, width, fonts);
            return;
        }
        var line = dc.getFontHeight(Graphics.FONT_TINY) / 2;
        small(dc, x, y - line, name.substring(0, split) as String, width);
        small(dc, x, y + line, name.substring(split + 1, name.length()) as String, width);
    }

    // The space closest to the middle of a long name, or 0 when it is one word
    function middleSpace(name as String) as Number {
        var chars = name.toCharArray();
        var best = 0;
        for (var i = 1; i < chars.size() - 1; i++) {
            if (chars[i] == ' ' && (i - chars.size() / 2).abs() < (best - chars.size() / 2).abs()) {
                best = i;
            }
        }
        return best;
    }

    function small(dc as Dc, x as Number, y as Number, value as String, width as Number) as Void {
        fitted(dc, x, y, value, width, [Graphics.FONT_TINY, Graphics.FONT_XTINY] as Array<FontDefinition>);
    }

    function arrow(dc as Dc, x as Number, y as Number, size as Number, up as Boolean) as Void {
        var tip = up ? y - size : y + size;
        dc.fillPolygon([[x - size, y], [x + size, y], [x, tip]] as Array<Graphics.Point2D>);
    }

    function isDigits(value as String) as Boolean {
        var chars = value.toCharArray();
        for (var i = 0; i < chars.size(); i++) {
            if (chars[i] < '0' || chars[i] > '9') {
                return false;
            }
        }
        return chars.size() > 0;
    }
}
