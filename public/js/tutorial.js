(function () {
  const LESSON_STEPS = {
    1: [
      {
        title: 'Lesson 1/3 • Mana & Casting',
        text: 'Blue crystals are your Mana. Tap a glowing card to cast it on the Training Dummy!',
        target: 'playable-card',
        advanceOn: 'card'
      },
      {
        title: 'Lesson 1/3 • End Turn',
        text: 'Nice shot! When you finish casting or run out of Mana, tap End Turn.',
        target: 'end-turn',
        advanceOn: 'turn'
      },
      {
        title: 'Lesson 1/3 • Finish the Fight',
        text: 'Mana refills (+1 max) and you draw a card each turn. Defeat the Training Dummy!',
        target: 'hand',
        advanceOn: 'none'
      }
    ],
    2: [
      {
        title: 'Lesson 2/3 • Shields',
        text: 'Shield absorbs damage before HP. Cast Earthen Rampart to protect yourself!',
        target: 'effect:SHIELD',
        advanceOn: 'card'
      },
      {
        title: 'Lesson 2/3 • Pass Turn',
        text: 'Great block! Tap End Turn to watch your Shield soak up the dummy attack.',
        target: 'end-turn',
        advanceOn: 'turn'
      },
      {
        title: 'Lesson 2/3 • Healing',
        text: 'Healing restores lost HP up to 100. Cast Healing Rain to recover!',
        target: 'effect:HEAL',
        advanceOn: 'card'
      },
      {
        title: 'Lesson 2/3 • Finish the Fight',
        text: 'Use your spells to defeat the Training Dummy and reach Lesson 3!',
        target: 'hand',
        advanceOn: 'none'
      }
    ],
    3: [
      {
        title: 'Lesson 3/3 • Burn',
        text: 'Burn hits the enemy for 3 turns in a row. Cast Ember Dart first!',
        target: 'effect:BURN',
        advanceOn: 'card'
      },
      {
        title: 'Lesson 3/3 • Pierce',
        text: 'The dummy has a Shield! Pierce ignores Shields—cast Brine Needle.',
        target: 'effect:PIERCE',
        advanceOn: 'card'
      },
      {
        title: 'Lesson 3/3 • Draw',
        text: 'Draw puts extra spells in your hand (max 5). Cast Zephyr Step or tap End Turn.',
        target: 'effect:DRAW',
        advanceOn: 'card-or-turn'
      },
      {
        title: 'Lesson 3/3 • Final Test',
        text: 'Defeat the Training Dummy to finish Training and earn 100 Gold!',
        target: 'hand',
        advanceOn: 'none'
      }
    ]
  };

  function createTutorialController({ coachEl, titleEl, textEl, skipBtn, onSkip }) {
    let activeLesson = null;
    let stepIndex = 0;
    let highlightedEl = null;
    let lastTurnNumber = null;

    function clearHighlight() {
      if (highlightedEl) {
        highlightedEl.classList.remove('sf-coach-highlight');
        highlightedEl = null;
      }
    }

    function findTargetElement(targetKey, duelState, currentUserId) {
      if (!targetKey || !duelState) return null;
      if (targetKey === 'end-turn') {
        return document.getElementById('endTurnBtn');
      }
      if (targetKey === 'hand') {
        return document.getElementById('playerHand');
      }
      if (targetKey === 'playable-card') {
        return document.querySelector('#playerHand .sf-card.is-playable');
      }
      if (targetKey.startsWith('effect:')) {
        const wanted = targetKey.slice(7);
        const me = duelState.players && duelState.players[currentUserId];
        if (me && Array.isArray(me.hand)) {
          const idx = me.hand.findIndex((c) => c && c.effectType === wanted && c.manaCost <= me.mana);
          if (idx !== -1) {
            const slots = document.querySelectorAll('#playerHand .sf-hand-slot');
            if (slots[idx]) {
              const cardEl = slots[idx].querySelector('.sf-card');
              if (cardEl) return cardEl;
            }
          }
        }
        return document.querySelector('#playerHand .sf-card.is-playable');
      }
      return null;
    }

    function render(duelState, currentUserId) {
      clearHighlight();
      if (!activeLesson || !coachEl) return;
      const steps = LESSON_STEPS[activeLesson];
      if (!steps || steps.length === 0) return;

      const step = steps[Math.min(stepIndex, steps.length - 1)];
      if (titleEl) {
        const replaySuffix = duelState && duelState.training && duelState.training.isReplay ? ' (Replay)' : '';
        titleEl.textContent = `${step.title}${replaySuffix}`;
      }
      if (textEl) {
        textEl.textContent = step.text;
      }
      coachEl.classList.remove('hidden');

      if (duelState && duelState.turnOwner === currentUserId) {
        const el = findTargetElement(step.target, duelState, currentUserId);
        if (el) {
          el.classList.add('sf-coach-highlight');
          highlightedEl = el;
        }
      }
    }

    function sync(duelState, currentUserId) {
      if (!duelState || !duelState.training) {
        activeLesson = null;
        lastTurnNumber = null;
        clearHighlight();
        if (coachEl) coachEl.classList.add('hidden');
        return;
      }

      const lessonNum = Number(duelState.training.lesson) || 1;
      if (activeLesson !== lessonNum) {
        activeLesson = lessonNum;
        stepIndex = 0;
        lastTurnNumber = duelState.turnNumber;
      } else if (lastTurnNumber !== null && duelState.turnNumber > lastTurnNumber) {
        const steps = LESSON_STEPS[activeLesson] || [];
        const step = steps[Math.min(stepIndex, steps.length - 1)];
        if (step && (step.advanceOn === 'turn' || step.advanceOn === 'card-or-turn')) {
          if (duelState.turnOwner === currentUserId && stepIndex < steps.length - 1) {
            stepIndex += 1;
          }
        }
        lastTurnNumber = duelState.turnNumber;
      }

      render(duelState, currentUserId);
    }

    function onPlayerCardPlayed() {
      if (!activeLesson) return;
      const steps = LESSON_STEPS[activeLesson] || [];
      const step = steps[Math.min(stepIndex, steps.length - 1)];
      if (step && (step.advanceOn === 'card' || step.advanceOn === 'card-or-turn')) {
        if (stepIndex < steps.length - 1) {
          stepIndex += 1;
        }
      }
    }

    function hide() {
      activeLesson = null;
      lastTurnNumber = null;
      clearHighlight();
      if (coachEl) coachEl.classList.add('hidden');
    }

    if (skipBtn && typeof onSkip === 'function') {
      skipBtn.addEventListener('click', () => {
        skipBtn.disabled = true;
        onSkip();
      });
    }

    return {
      sync,
      onPlayerCardPlayed,
      hide
    };
  }

  window.SpellForgeTutorial = { createTutorialController, LESSON_STEPS };
})();
