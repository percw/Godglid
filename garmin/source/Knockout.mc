import Toybox.Lang;

class Round {
    var number as Number;
    // The first duel of the round
    var first as Number;
    var entrants as Array<Number>;

    function initialize(number as Number, first as Number, entrants as Array<Number>) {
        self.number = number;
        self.first = first;
        self.entrants = entrants;
    }

    function duelCount() as Number {
        return entrants.size() / 2;
    }
}

// A knockout with two or more pairs. Duels are numbered in the order they are run: the first round
// from top to bottom, then the next round, with the final last. Pairs are referred to by their place in `names`.
// With an odd number, the last pair skips the round and comes first in the next one.
// Same rules as src/lib/knockout.ts in the web app.
class Knockout {
    var names as Array<String>;
    var notes as Array<String>;
    var winners as Array<Number>;
    var gaps as Array<Number>;

    function initialize(names as Array<String>, notes as Array<String>, winners as Array<Number>, gaps as Array<Number>) {
        self.names = names;
        self.notes = notes;
        self.winners = winners;
        self.gaps = gaps;
    }

    function duelCount() as Number {
        return names.size() - 1;
    }

    function isDone() as Boolean {
        return winners.size() >= duelCount();
    }

    // Which round a duel belongs to. Earlier rounds must be decided.
    function roundOf(duel as Number) as Round {
        var entrants = [] as Array<Number>;
        for (var i = 0; i < names.size(); i++) {
            entrants.add(i);
        }
        var first = 0;
        var number = 1;
        while (duel >= first + entrants.size() / 2 && entrants.size() > 2) {
            var next = [] as Array<Number>;
            if (entrants.size() % 2 == 1) {
                next.add(entrants[entrants.size() - 1]);
            }
            next.addAll(winners.slice(first, first + entrants.size() / 2) as Array<Number>);
            first += entrants.size() / 2;
            number++;
            entrants = next;
        }
        return new Round(number, first, entrants);
    }

    // The two pairs that meet in a duel
    function pairsIn(duel as Number) as Array<Number> {
        var round = roundOf(duel);
        var place = (duel - round.first) * 2;
        return [round.entrants[place], round.entrants[place + 1]] as Array<Number>;
    }

    function record(winner as Number, gap as Number) as Void {
        winners.add(winner);
        gaps.add(gap);
    }

    function undo() as Void {
        var last = winners.size() - 1;
        if (last >= 0) {
            winners = winners.slice(0, last) as Array<Number>;
            gaps = gaps.slice(0, last) as Array<Number>;
        }
    }

    // [pair, centimetres behind the winner], best first. The gaps are summed along the duels.
    function standings() as Array<Array<Number>> {
        var rows = [[winners[duelCount() - 1], 0] as Array<Number>] as Array<Array<Number>>;
        for (var duel = duelCount() - 1; duel >= 0; duel--) {
            var pairs = pairsIn(duel);
            var winner = winners[duel];
            var loser = winner == pairs[0] ? pairs[1] : pairs[0];
            var behind = 0;
            for (var i = 0; i < rows.size(); i++) {
                if (rows[i][0] == winner) {
                    behind = rows[i][1] + gaps[duel];
                }
            }
            var place = rows.size();
            while (place > 0 && rows[place - 1][1] > behind) {
                place--;
            }
            var before = rows.slice(0, place) as Array<Array<Number>>;
            before.add([loser, behind] as Array<Number>);
            before.addAll(rows.slice(place, null) as Array<Array<Number>>);
            rows = before;
        }
        return rows;
    }
}
