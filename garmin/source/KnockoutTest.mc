import Toybox.Lang;
import Toybox.Test;

(:test)
function fourPairsMeetInOrder(logger as Logger) as Boolean {
    var test = new Knockout(["A", "B", "C", "D"], ["", "", "", ""], [], []);
    Test.assertEqual(test.pairsIn(0).toString(), [0, 1].toString());
    test.record(1, 10);
    Test.assertEqual(test.pairsIn(1).toString(), [2, 3].toString());
    test.record(2, 5);
    Test.assertEqual(test.pairsIn(2).toString(), [1, 2].toString());
    Test.assert(!test.isDone());
    test.record(2, 15);
    Test.assert(test.isDone());
    // C wins, B lost the final by 15, D lost to C by 5, A lost to B by 10
    Test.assertEqual(test.standings().toString(), [[2, 0], [3, 5], [1, 15], [0, 25]].toString());
    return true;
}

(:test)
function eightPairsHaveThreeRounds(logger as Logger) as Boolean {
    var names = ["1", "2", "3", "4", "5", "6", "7", "8"];
    var test = new Knockout(names, names, [], []);
    for (var i = 0; i < 4; i++) {
        test.record(i * 2 + 1, 0);
    }
    Test.assertEqual(test.roundOf(3).number, 1);
    Test.assertEqual(test.roundOf(4).number, 2);
    Test.assertEqual(test.roundOf(4).duelCount(), 2);
    Test.assertEqual(test.pairsIn(5).toString(), [5, 7].toString());
    return true;
}

(:test)
function theLastOfAnOddNumberSkipsARound(logger as Logger) as Boolean {
    var test = new Knockout(["A", "B", "C", "D", "E"], ["", "", "", "", ""], [], []);
    test.record(0, 5);
    test.record(3, 5);
    // E waited, and now meets A. D waits for the final.
    Test.assertEqual(test.pairsIn(2).toString(), [4, 0].toString());
    test.record(4, 10);
    Test.assertEqual(test.pairsIn(3).toString(), [3, 4].toString());
    test.record(4, 10);
    Test.assert(test.isDone());
    Test.assertEqual(test.standings().toString(), [[4, 0], [3, 10], [0, 10], [1, 15], [2, 15]].toString());
    return true;
}

(:test)
function undoTakesAwayOneDuel(logger as Logger) as Boolean {
    var test = new Knockout(["A", "B"], ["", ""], [], []);
    test.undo();
    test.record(0, 20);
    Test.assert(test.isDone());
    test.undo();
    Test.assertEqual(test.winners.size(), 0);
    Test.assertEqual(test.gaps.size(), 0);
    return true;
}
