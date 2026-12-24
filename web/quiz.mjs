import { $, action, el, route, share } from './ui.mjs';
import { sharedNames } from './model.mjs';

// The URL points to an unplayed question. Keep guesses and the score only
// in this tab, including during a detour into the company records.
export function createQuiz(rounds, { sourceLink, companyLink, browse }) {
  const panel = $('quiz');
  let order, answers, at;

  function reset(id) {
    const start = Math.max(
      0,
      rounds.findIndex((round) => round.id === id),
    );
    order = [...rounds.slice(start), ...rounds.slice(0, start)];
    answers = [];
    at = 0;
  }
  reset();

  function ticket(row, label, reveal) {
    const stub = el('div', 'ticket');
    stub.append(el('div', 'kicker', label), el('h3', '', row.title));
    if (reveal)
      stub.append(el('p', '', row.companies.join(' · ')), sourceLink(row));
    return stub;
  }

  function render(focus = true) {
    const { id, clue, answer, options } = order[at];
    const selected = answers[at];
    const score = answers.filter((row, i) => row === order[i].answer).length;
    const finished = answers.length === order.length;
    const heading = el('h2', '', 'Double Feature');
    const head = el('div', 'row billing');
    const copy = action('Copy question', null, 'btn');
    share(copy);
    head.append(heading, copy);
    const progress = el('div', 'progress');
    const strip = el('div', 'frames');
    strip.setAttribute('aria-hidden', 'true');
    for (const [i, round] of order.entries()) {
      const right = answers[i] === round.answer;
      strip.append(
        el(
          'span',
          answers[i] ? (right ? 'right' : 'wrong') : i === at ? 'current' : '',
          answers[i] ? (right ? '✓' : '×') : i + 1,
        ),
      );
    }
    progress.append(
      el('b', '', 'Round ' + (at + 1) + ' of ' + order.length),
      strip,
      el('b', '', 'Score ' + score + '/' + order.length),
    );

    const prompt = el('h3', 'prompt');
    prompt.tabIndex = -1;
    const bill = el('div', 'bill');
    const actions = el('div', 'row quiz-actions');
    const help = el('p', 'note');
    if (!selected) {
      prompt.textContent = 'Which other title lists the same company name?';
      const choices = el('div', 'choices');
      for (const [i, row] of options.entries()) {
        const button = action('', () => {
          answers[at] = row;
          render();
        });
        button.append(el('span', '', String.fromCharCode(65 + i)), row.title);
        choices.append(button);
      }
      bill.append(ticket(clue, 'Now showing', false), choices);
      help.textContent =
        'Pick one for a point. Match the exact company name in the federal lists, including punctuation.';
    } else {
      const correct = selected === answer;
      prompt.textContent =
        (correct ? 'It’s a match! +1' : 'Here’s the match.') +
        (finished
          ? ' Final score ' + score + ' out of ' + order.length + '.'
          : '');
      bill.classList.add('reveal');
      bill.append(
        ticket(clue, 'Now showing', true),
        ticket(answer, 'Same company name', true),
      );
      const follow = el('div', 'follow');
      for (const name of sharedNames(clue, answer))
        follow.append(companyLink(name, 'Explore '));
      const next = action(
        finished ? 'Play again ↻' : 'Next question →',
        () => {
          if (finished) reset();
          else at++;
          render();
        },
        'btn primary',
      );
      actions.append(follow, next);
      help.textContent =
        'Canadian Heritage · Part A certificates. Both entries list the same name. This doesn’t establish ownership.';
      if (!correct) {
        const miss = el('div', 'miss');
        miss.append(
          el('b', '', 'Your pick · ' + selected.title),
          ' lists ' + selected.companies.join(' · ') + ' ',
          sourceLink(selected),
        );
        bill.append(miss);
      }
    }
    // A visitor tabbing straight from the prompt to choice A also needs
    // to hear the clue and, on the reveal, the matched entries.
    progress.id = 'quiz-progress';
    const tickets = Array.from(bill.querySelectorAll('.ticket'));
    tickets.forEach((stub, i) => {
      stub.id = 'quiz-ticket-' + i;
    });
    prompt.setAttribute(
      'aria-describedby',
      [progress.id, ...tickets.map((stub) => stub.id)].join(' '),
    );
    const exit = action('← Search records', browse, 'btn');
    panel.replaceChildren(head, progress, prompt, bill, actions, help, exit);
    $('play-label').textContent = finished
      ? 'View score'
      : answers.length
        ? 'Resume quiz'
        : 'Play the quiz';
    route({ round: id });
    if (focus) {
      prompt.focus({ preventScroll: true });
      panel.scrollIntoView({ block: 'start' });
    }
  }
  return { render, reset };
}
