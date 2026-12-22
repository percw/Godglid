import Toybox.Application.Storage;
import Toybox.Communications;
import Toybox.Cryptography;
import Toybox.Lang;
import Toybox.StringUtil;
import Toybox.Time;

const CODE_LETTERS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const CODE_SECONDS = 600;

enum Contact {
    CONTACT_OK,
    CONTACT_NO_PHONE,
    CONTACT_NO_SERVER
}

// The test on the watch and its exchange with GodGlid. Everything is stored after each duel, so the test
// survives a closed app, and results wait on the watch until the phone is near.
//
// The watch owns one document, `watchChannels/<random id>`. GodGlid writes tests to it and the watch
// writes results. A short code, `watchPairings/<code>`, tells GodGlid the id once.
class Session {
    var test as Knockout?;
    var paired as Boolean;
    var code as String?;
    var contact as Contact = CONTACT_OK;

    private var _testId as String?;
    private var _channel as String;
    private var _channelMade as Boolean;
    // Duels GodGlid has received, or -1 when something was undone or never sent
    private var _sent as Number;
    private var _busy as Boolean = false;
    private var _pairedAt as String?;
    private var _codeMade as Number = 0;
    private var _wantedCode as String?;
    private var _sendingCount as Number = 0;
    private var _sendingId as String?;
    private var _replace as Boolean = false;
    private var _onChange as Method(newTest as Boolean) as Void;

    function initialize(onChange as Method(newTest as Boolean) as Void) {
        _onChange = onChange;
        var channel = Storage.getValue("channel") as String?;
        if (channel == null) {
            channel = randomHex();
            Storage.setValue("channel", channel);
        }
        _channel = channel;
        _channelMade = Storage.getValue("channelMade") == true;
        _pairedAt = Storage.getValue("pairedAt") as String?;
        paired = _pairedAt != null;
        _sent = 0;

        var saved = Storage.getValue("test") as Dictionary?;
        if (saved != null) {
            _testId = saved["id"] as String;
            _sent = saved["sent"] as Number;
            test = new Knockout(
                saved["names"] as Array<String>,
                saved["notes"] as Array<String>,
                saved["winners"] as Array<Number>,
                saved["gaps"] as Array<Number>
            );
        }
    }

    function isSent() as Boolean {
        return test == null || _sent == (test as Knockout).winners.size();
    }

    // Called after a duel is recorded or undone
    function duelsChanged(undone as Boolean) as Void {
        if (undone) {
            _sent = -1;
        }
        save();
        sync(false);
    }

    // Shows a new code, for the first phone or for another one
    function startPairing() as Void {
        paired = false;
        code = null;
        _codeMade = 0;
        sync(true);
    }

    function cancelPairing() as Void {
        paired = _pairedAt != null;
        code = null;
    }

    // Lets the next test from GodGlid replace one that is under way
    function fetchNewTest() as Void {
        _replace = true;
        sync(true);
    }

    // Sends what GodGlid lacks, otherwise looks for something new when `look` is set
    function sync(look as Boolean) as Void {
        if (_busy) {
            return;
        }
        if (!paired && (code == null || Time.now().value() - _codeMade > CODE_SECONDS)) {
            makeCode();
        } else if (paired && !isSent()) {
            sendResult();
        } else if (look) {
            request(FIRESTORE_URL + "/watchChannels/" + _channel, null, method(:onChannel));
        }
    }

    private function save() as Void {
        var current = test;
        if (current != null) {
            Storage.setValue("test", {
                "id" => _testId,
                "sent" => _sent,
                "names" => current.names,
                "notes" => current.notes,
                "winners" => current.winners,
                "gaps" => current.gaps
            } as Dictionary<Application.PropertyKeyType, Application.PropertyValueType>);
        }
    }

    private function randomHex() as String {
        return StringUtil.convertEncodedString(Cryptography.randomBytes(16), {
            :fromRepresentation => StringUtil.REPRESENTATION_BYTE_ARRAY,
            :toRepresentation => StringUtil.REPRESENTATION_STRING_HEX
        }) as String;
    }

    private function makeCode() as Void {
        var bytes = Cryptography.randomBytes(6);
        var next = "";
        for (var i = 0; i < 6; i++) {
            var at = bytes[i] & 31;
            next += CODE_LETTERS.substring(at, at + 1);
        }
        _wantedCode = next;
        var writes = [] as Array<Dictionary>;
        if (!_channelMade) {
            writes.add(createWrite("watchChannels/" + _channel, {}));
        }
        writes.add(createWrite("watchPairings/" + next, { "channel" => { "stringValue" => _channel } }));
        commit(writes, method(:onCodeMade));
    }

    function onCodeMade(status as Number, data as Dictionary or String or Null) as Void {
        _busy = false;
        noteContact(status);
        if (status == 200) {
            _channelMade = true;
            Storage.setValue("channelMade", true);
            code = _wantedCode;
            _codeMade = Time.now().value();
        } else if (status == 409) {
            // The channel or the code exists already; the next attempt uses a new code
            _channelMade = true;
        }
        _onChange.invoke(false);
    }

    private function sendResult() as Void {
        var current = test as Knockout;
        // Winner and centimetres for each duel, such as "0:10 3:5"
        var duels = "";
        for (var i = 0; i < current.winners.size(); i++) {
            duels += (i == 0 ? "" : " ") + current.winners[i] + ":" + current.gaps[i];
        }
        _sendingCount = current.winners.size();
        _sendingId = _testId;
        commit([{
            "update" => {
                "name" => DOCUMENTS + "/watchChannels/" + _channel,
                "fields" => {
                    "resultFor" => { "stringValue" => _testId },
                    "duels" => { "stringValue" => duels }
                }
            },
            "updateMask" => { "fieldPaths" => ["resultFor", "duels"] },
            "currentDocument" => { "exists" => true }
        }] as Array<Dictionary>, method(:onResultSent));
    }

    function onResultSent(status as Number, data as Dictionary or String or Null) as Void {
        _busy = false;
        noteContact(status);
        if (status == 200 && _sendingId.equals(_testId)) {
            _sent = _sendingCount;
            save();
        }
        _onChange.invoke(false);
        // Another duel may have been decided while this was on its way
        if (status == 200 && !isSent()) {
            sync(false);
        }
    }

    function onChannel(status as Number, data as Dictionary or String or Null) as Void {
        _busy = false;
        noteContact(status);
        var isNew = false;
        if (status == 200 && data instanceof Dictionary) {
            var fields = data["fields"] as Dictionary?;
            if (fields != null) {
                var pairedAt = value(fields, "pairedAt", "timestampValue") as String?;
                if (pairedAt != null && !pairedAt.equals(_pairedAt)) {
                    _pairedAt = pairedAt;
                    Storage.setValue("pairedAt", pairedAt);
                    paired = true;
                    code = null;
                }
                isNew = paired && takeTest(fields);
            }
        }
        _onChange.invoke(isNew);
    }

    private function takeTest(fields as Dictionary) as Boolean {
        var id = value(fields, "testId", "stringValue") as String?;
        if (id == null || id.equals(_testId)) {
            return false;
        }
        var current = test;
        var underWay = current != null && current.winners.size() > 0 && !current.isDone();
        if (!isSent() || (underWay && !_replace)) {
            return false;
        }
        var names = strings(fields, "names");
        var notes = strings(fields, "notes");
        if (names.size() < 2 || notes.size() != names.size()) {
            return false;
        }
        _testId = id;
        _sent = 0;
        _replace = false;
        test = new Knockout(names, notes, [] as Array<Number>, [] as Array<Number>);
        save();
        return true;
    }

    private function value(fields as Dictionary, name as String, type as String) as Object? {
        var field = fields[name] as Dictionary?;
        return field == null ? null : field[type];
    }

    private function strings(fields as Dictionary, name as String) as Array<String> {
        var result = [] as Array<String>;
        var list = value(fields, name, "arrayValue") as Dictionary?;
        var values = list == null ? null : list["values"] as Array<Dictionary>?;
        if (values != null) {
            for (var i = 0; i < values.size(); i++) {
                result.add(values[i]["stringValue"] as String);
            }
        }
        return result;
    }

    private function createWrite(path as String, fields as Dictionary) as Dictionary {
        return {
            "update" => { "name" => DOCUMENTS + "/" + path, "fields" => fields },
            "updateTransforms" => [{ "fieldPath" => "createdAt", "setToServerValue" => "REQUEST_TIME" }],
            "currentDocument" => { "exists" => false }
        };
    }

    private function commit(writes as Array<Dictionary>, callback as Method(status as Number, data as Dictionary or String or Null) as Void) as Void {
        request(FIRESTORE_URL + ":commit", { "writes" => writes }, callback);
    }

    private function request(url as String, body as Dictionary?, callback as Method(status as Number, data as Dictionary or String or Null) as Void) as Void {
        _busy = true;
        Communications.makeWebRequest(url, body as Dictionary<Object, Object>?, {
            :method => body == null ? Communications.HTTP_REQUEST_METHOD_GET : Communications.HTTP_REQUEST_METHOD_POST,
            :headers => { "Content-Type" => Communications.REQUEST_CONTENT_TYPE_JSON },
            :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
        }, callback);
    }

    private function noteContact(status as Number) as Void {
        // Negative codes come from the watch itself: no phone, or the phone has no network
        contact = status == 200 ? CONTACT_OK : status < 0 ? CONTACT_NO_PHONE : CONTACT_NO_SERVER;
    }
}
