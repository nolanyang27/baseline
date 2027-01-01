# Goals for the test on real headlines

Written and pushed on January 1, 2027, before any headline was collected. [headlines-100.md](headlines-100.md) says how the headlines are picked. This file says how the answers are marked and what counts as a pass. Neither changes once collecting starts.

## What is tested

"Try your own headline" on the front page, as a visitor would use it: paste a headline, read the answer. Most health headlines print no 95% interval and no size for each group, so this tests the reading and the usual rates. It doesn't test the math that works a starting risk back from an interval, which has its own tests.

## The run

1. The code is frozen, and its commit is pushed, before the list is opened. The list's SHA-256 is recorded before that too.
2. Each headline goes in word for word through the page's own link (`index.html#headline=`), with nothing added or typed.
3. If the page shows an answer, that's the answer. If it offers a choice of people, such as women and men or age groups, the first one is pressed once, and the headline is counted as "after one tap". Nothing else is pressed.
4. Everything the page shows is saved as text. There is one run. A crash or an empty page counts as a wrong answer.

## The marks

Every headline gets exactly one of these, from the saved text and the headline. The story behind it isn't opened.

- **People.** It shows a number of people out of 10,000 (or a larger round number), for the illness, direction, size and people the headline names.
- **Question.** It shows no number, gives a true reason why, and asks a question that fits the headline.
- **No help.** It shows no number, and says only that it couldn't read the headline or asks something that doesn't fit. Nothing it says is false.
- **Wrong.** It says something false about the headline. That means the wrong direction or size, the wrong illness or people with no warning about it, the two groups swapped, or a false reason, such as calling a risk a change over time.

A wrong answer that shows a number of people is also marked **confident and wrong**. That is the worst kind, because a reader would believe it. A number that leaves out an exact limit in the headline, such as "within a week" or "up to", without saying so, is wrong.

If a mark is hard to settle, it gets the worse of the two. Every answer is marked twice, the second time without the first marks, apart from the work on the code. Differences are settled by these definitions and listed. No person has reviewed the marks.

## Goals

| Goal | Pass |
|---|---|
| 1. It helps | At least **80 of 100** are marked people or question |
| 2. It gives a number | At least **25 of 100** are marked people |
| 3. It rarely misreads | At most **10 of 100** are wrong |
| 4. It hardly ever bluffs | At most **3 of 100** are confident and wrong |

If fewer than 100 headlines are collected, the same shares apply, rounded against Baseline.

## What gets published

Every headline with its link, the saved answer, both marks and the four counts, whether the goals are met or missed. The counts are also given without any headline that was already used to build or test Baseline. The front page gives the misreadings beside the good answers.

After the run, the code changes only for a clear error, and the score stays what it was. The set isn't blind, and it's never added to any other test.
