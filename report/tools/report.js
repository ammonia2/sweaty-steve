// Builds report/report.docx.  From the repository root:
//   PYTHONPATH=. uv run python report/tools/make_data.py && node report/tools/report.js
const path = require('path');
const { P, H1, H2, B, EQ, TODO, BREAK, CAPTION, T, AFTER_TABLE, IMG, build, TITLE } = require('./lib');
const data = require('./data.json');
const ROOT = path.resolve(__dirname, '../..');
const fig = (p) => path.join(ROOT, 'report/figures', p);

const A = ['-', 'K', 'J', 'JK', 'B', 'BK', 'BJ', 'BJK', 'F', 'FK', 'FJ', 'FJK'];
const f3 = (v) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(3);
const f2 = (v) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(2);
const M = data.M;

// Excerpt of the snapshot-20 critic game: the two rows the equilibrium uses and the rows they dominate.
const exRows = [5, 7, 4, 6, 0, 8];
const exCols = [0, 3, 5, 7, 8, 11];
const excerpt = T(['P1 \\ P2', ...exCols.map((j) => A[j])],
  exRows.map((i) => [A[i], ...exCols.map((j) => f3(M[i][j]))]),
  [1100, ...exCols.map(() => 1150)], { firstColBold: true, highlight: [[0, 2], [0, 6], [1, 2], [1, 6]] });

const pct = (x) => (100 * +x).toFixed(0);
const commitTable = T(
  ['Hold (ticks)', 'Scorer', 'Opponent', 'W–D–L', 'Win rate [95% CI]', 'Goal share', 'Cut off', 's / match'],
  data.summary.map((r) => [r.hold_ticks, r.scorer, r.opponent === 'ppo' ? 'PPO' : 'baseline', `${r.wins}–${r.draws}–${r.losses}`,
    `${pct(r.win_rate)}% [${pct(r.win_lo)}, ${pct(r.win_hi)}]`, `${pct(r.goal_share)}%`, `${r.cut_off}`, (+r.mean_compute_s).toFixed(0)]),
  [900, 1000, 1000, 1000, 1700, 1000, 800, 1000], { size: 18 });

const short = { 'nash-heuristic-6': 'Nash-H', 'nash-critic-6': 'Nash-C', 'bayes-critic-6': 'Bayes-C', ppo: 'PPO', baseline: 'Baseline', rusher: 'Rusher', camper: 'Camper' };
const tnames = data.tour[0].slice(1);
const tourTable = T(['row vs column', ...tnames.map((n) => short[n])],
  data.tour.slice(1).map((r) => [short[r[0]], ...r.slice(1).map((v) => f2(+v))]),
  [1250, ...tnames.map(() => 1110)], { size: 18, firstColBold: true });

const fullMatrix = T(['', ...A], M.map((r, i) => [A[i], ...r.map(f3)]), [626, ...A.map(() => 700)], { size: 16, firstColBold: true });

// Hand-work scans: sized to about 760 px tall so each fills one page; width follows each scan's aspect.
const scan = (name, w, h) => IMG(fig(`hand/${name}`), w, h, 'jpg');

const children = [
  TITLE('Nash vs PPO: equilibrium play in a physics football game'),
  P('Game Theory semester project. Instructor: Mahnoor Tariq.'),
  P('Group: Abdullah (23i-0121), Saim (23i-2065), Hasaan (23i-0094), Shahmeer (23i-0119), Ali (23i-0076).'),
  P('Code and data: `github.com/ammonia2/sweaty-steve`; the game: `github.com/ammonia2/football-bangers`.'),

  H1('1. Problem and reading'),
  P('The game is a two-player "head football" match. Each player has one head and one boot. There is a ball and two goals, and the first to 7 goals wins. The physics is a deterministic Box2D simulation stepped 30 times a second (one *tick*). The same state and the same button presses always give the same next state, so a match can be saved, played forward and restored exactly.'),
  P('Each player chooses a move (stand, back, forward), jump or not, and kick or not: 3 × 2 × 2 = 12 actions, chosen every 2 ticks. Power-ups are off, so nothing random happens during play and both players see the whole state. The only thing a player cannot see is the button the opponent presses at the same instant.'),
  P('**Question.** Does a bot that solves the game at every moment (the *Nash bot*) beat a bot trained by self-play reinforcement learning (the *PPO bot*; Schulman et al., 2017)? We add a *Bayesian bot* that models its opponent, three scripted bots, and a round-robin tournament whose results drive replicator dynamics ("which bot evolves better").'),
  P('**Reading.** The theory is from Shoham and Leyton-Brown (2009): normal-form games and the minimax theorem (ch. 3), extensive form, information sets and recall (ch. 5), repeated and stochastic games (§6.1–6.2), Bayesian games (§6.3) and evolutionary dynamics (§7.7). Shapley (1953) showed that two-player zero-sum stochastic games have a value and stationary optimal strategies. Minimax-Q (Littman, 1994) solves a matrix game at each state. The closest modern design is ReBeL (Brown et al., 2020): a value network at the leaves of a small search solved for equilibrium. Libratus and Pluribus (Brown and Sandholm, 2018, 2019) combine an offline strategy with an equilibrium computed live for the situation at hand, which is the shape of our Nash bot. Regret matching (Hart and Mas-Colell, 2000) is our second solver.'),

  H1('2. The bots'),
  H2('2.1 The Nash bot'),
  P('When it plans, the Nash bot builds a 12 × 12 zero-sum game for the current moment. For every pair of actions (mine *a*, theirs *b*), the game server saves the match, plays the pair forward for 30 ticks (one second, both holding their buttons: `follow = hold`), scores the end position and restores the match. A goal inside the look-ahead scores ±1. Otherwise a scorer *s* rates the position, clipped to ±0.99:'),
  B('**Heuristic**: s = 0.5 · tanh(2.7·ball x + 1.0·ball vₓ − 0.2·(my x + their x) + 0.2·(my vₓ + their vₓ)), x from −1 (my goal) to +1 (theirs). The weights come from a small pilot (§9).'),
  B('**Critic**: the PPO bot\'s value network V, asked from both sides: s = (V(my view) − V(their view)) / 2. Swapping the views negates both scorers, so the game is exactly zero-sum.'),
  P('By the minimax theorem the game has a value *v* and a mixed strategy x∗ that earns at least *v* against any opponent. The bot solves for x∗ by linear programming (or regret matching), samples one action and **commits** to it for 3 decisions (6 ticks, 0.2 s) or 7 (14 ticks), then plans again. Re-sampling every decision would make it jitter. One plan is 144 × 30 ticks of physics, about 0.6 s on one core, so matches run offline, one per core.'),
  H2('2.2 The other bots'),
  B('**PPO**: an actor–critic network trained by self-play for 50 M steps against a pool of past versions and scripted bots (stage 2 in the game repository). It samples from its softmax every decision; its discount is γ = 0.995 per decision.'),
  B('**Bayesian**: the same payoff matrix and commitment as the Nash bot, but instead of the equilibrium it plays the best reply to a prediction of the opponent, built from a belief over opponent types (§6).'),
  B('**Scripted**: *baseline* (the game\'s fixed yardstick: chase, back off, kick, hop), *rusher* (always runs at the ball and kicks) and *camper* (holds a spot near its own goal).'),

  H1('3. One decision as a normal-form game'),
  P('Section 2 of the design document took snapshots of a real match (seed 7: P1 runs forward, P2 stands). We use the one after 20 decisions, scored by the critic. The full matrix is in Appendix A.1 (Table A1); Table 1 shows six rows and columns.'),
  excerpt,
  CAPTION('Table 1. Payoffs to P1 (critic scorer, snapshot after 20 decisions). Labels: - stand, B back, F forward, J jump, K kick. Shaded: the 2 × 2 game the equilibrium lives in.'),
  P('**No pure equilibrium.** P1\'s best guaranteed pure payoff (maximin) is 0.004, with BK. P2\'s (minimax) is 0.062, with "-". Since 0.004 < 0.062 there is no saddle point, so the players must mix.'),
  P('**Dominance.** BK beats every row that starts with stand or forward in every column. BJK strictly dominates BJ, and BK weakly dominates B. Only BK and BJK are left. Against those two rows, P2\'s lower envelope (the graphical method) is formed by JK and FJK, which leaves a 2 × 2 game.'),
  P('**Equilibrium.** Solving the 2 × 2 game by indifference gives x∗ = (BK 0.61, BJK 0.39), y∗ = (JK 0.62, FJK 0.38) and v = 0.042. The LP on the full matrix gives the same: 0.6115 / 0.3885, value 0.0421. Regret matching (2,000 iterations) reaches 0.0419 with exploitability 0.0016. Both moves go back towards P1\'s own goal and kick. Whether to jump as well is a guess against whether P2 jumps forward. Any fixed choice can be punished.'),
  P('**Same state, different scorer.** After 10 decisions, the ball-only heuristic has only 7 distinct values among 144 cells and says "forward, value 0". The critic tells all 144 cells apart and says "back, value −0.076". The scorer, not the solver, decides how the bot plays, which is why Nash + heuristic and Nash + critic are separate bots.'),
  TODO('Hand calculation: Appendix A.1 (maximin and minimax, best responses, dominance, graphical method, indifference).'),

  H1('4. Extensive form, information and recall'),
  P('**Information sets.** One decision is a simultaneous move. As an extensive-form game, P1 moves first and P2 moves without seeing P1\'s choice, so all of P2\'s nodes lie in one information set (Appendix A.2 draws the tree for the 2 × 2 game of §3). The game has *imperfect information*, but only in this narrow sense: positions, velocities, score and clock are common knowledge. The value of the hidden button is measurable in that 2 × 2 game. If P2 could see P1\'s move, P1 would get only max over rows of the row minimum = 0.006. If P1 could see P2\'s move, P1 would get 0.065. Simultaneous play gives v = 0.042, between the two.'),
  P('**Recall.** A player has *perfect recall* if it never forgets what it knew or did. Neither of our learned bots remembers its own past choices. The Nash bot decides from the current state only, and so does the PPO actor (no recurrent memory). Both therefore have *imperfect recall*. The only memory in the system is the Nash bot\'s commitment counter and the Bayesian bot\'s belief, which is memory of the *opponent*.'),
  P('**Mixed vs behavioural strategies.** A *mixed* strategy draws one pure plan before the game. A *behavioural* strategy draws afresh at each information set. Kuhn\'s theorem says the two are equivalent under perfect recall. Without it they are not. Take a player who decides twice between L and R with payoffs LL 1, LR 8, RL 6, RR 2 and cannot tell its two decisions apart. Its pure strategies are only "always L" and "always R", so the 50/50 mixture earns (1 + 2)/2 = 1.5 and the best mixture earns 2. A fresh fair coin at each decision earns ¼(1 + 8 + 6 + 2) = 4.25, and the best coin, p(L) = 5/11, earns 4.27. Conversely, no behavioural coin p can reproduce "50% LL, 50% RR", because that would need p² = ½, (1 − p)² = ½ and p(1 − p) = 0 at once.'),
  P('Our bots are behavioural: the LP mix and PPO\'s softmax are re-drawn at every plan. For our game this is no loss. Shapley (1953) proves that stationary strategies, which depend only on the state, are optimal in zero-sum stochastic games with observed states, so memory of one\'s own past actions adds nothing. The position on screen also carries partial memory: a bot that has been attacking is already upfield.'),
  TODO('Hand calculation: Appendix A.2 (game tree with information set, value with and without the hidden move, the L/R recall example).'),

  H1('5. Repeated and stochastic games'),
  P('Every two ticks both players play a stage game, but the stage game depends on where the ball and players are, and today\'s buttons move them. A game whose stage game depends on a state that the actions change is a *stochastic* (Markov) game (Shapley, 1953). A repeated game is the special case with a single state. In each state the right stage game is'),
  EQ('M_s(a, b) = r(s, a, b) + V(s′)'),
  P('with r the reward for a goal and V the value of the next state. The Nash bot builds exactly this, with s′ 30 ticks ahead under `hold` and V estimated by a scorer. It is one step of Shapley\'s recursion with an estimated continuation value.'),
  P('At a coarser level the match *is* a finitely repeated game. Every goal resets the ball and players, and only the score carries over. With goal difference as the payoff, a first-to-7 match is a finite sequence of identical "play one point" games. If each point is won independently with probability g, the match is won with probability Σₖ₌₀⁶ C(6+k, k) g⁷ (1−g)ᵏ.'),
  P('**Repetition cannot create cooperation here.** In a general-sum game the folk theorem supports many outcomes above the stage equilibrium. In a two-player zero-sum game the minmax values are v and −v and every feasible payoff vector has u₁ + u₂ = 0, so the only individually rational vector is (v, −v). Finite repetition gives the same answer by backward induction. Playing the equilibrium point by point is an equilibrium of the whole match.'),
  P('**Discounting.** PPO\'s γ = 0.995 per decision is a literal discount factor with effective horizon 1/(1 − γ) = 200 decisions (13.3 s). A goal 5 s ahead (75 decisions) is worth 0.995⁷⁵ ≈ 0.69 of a goal now, and one 200 decisions ahead 0.37. Earning the snapshot value v = 0.0421 at every decision forever is worth v/(1 − γ) = 8.42. The Nash bot has no discount: it looks 1 s ahead and leaves the rest to V. History helps only against opponents that do not play the equilibrium, which is what the Bayesian bot exploits (§6).'),
  TODO('Hand calculation: Appendix A.3 (discounting).'),

  H1('6. Bayesian bot: payoffs and equilibrium check'),
  P('The Bayesian bot does not know which opponent it faces. It holds a belief μ over three *types*: PPO, rusher and camper, with a uniform prior. Each type gives a probability for every action from the opponent\'s own view: PPO from its softmax, the scripted types as their deterministic choice with probability 1 − ε and ε/11 on each other action (ε = 0.05). After each observed move *b* it applies Bayes\' rule:'),
  EQ('μ′(t) = μ(t) · P(b | t) / Σᵤ μ(u) · P(b | u)'),
  P('It then predicts the opponent\'s mix q = Σₜ μ(t) P(· | t) and plays the best reply argmaxₐ (M q)ₐ on the same matrix M the Nash bot uses. A floor of 10⁻⁶ keeps a type from being ruled out for good: PPO gives some moves probability 0, and a single surprise would otherwise erase it.'),
  P('**On real data.** In the snapshot match P2 stands still. At the first decision P(stand) is 0.041 under PPO and 0.0045 under each scripted type. Three standing moves take the belief in PPO from 1/3 to 0.82, 0.977 and 0.997. Against the predicted PPO mix in the §3 game, the expected payoffs are 0.068 for BK, 0.060 for B, 0.018 for BJK and 0.009 for BJ. The best reply is pure BK.'),
  P('**Equilibrium check.** BK is a best reply to q but not part of an equilibrium of M. A rational opponent who knew it would answer FK and hold the Bayesian bot to 0.004, below the value 0.042, so its exploitability is 0.038. The Nash mix, in turn, earns only 0.048 against the PPO prediction instead of the 0.068 available. That trade-off, safety against exploitation, is the result we expected. Over a whole population of opponents (the tournament, §8), with a uniform prior over PPO, rusher and camper, the expected goal difference is 6.53 for the Bayesian bot, 6.17 for Nash + critic and 4.43 for PPO. Once the opponent pool also contains a Nash + critic bot with probability above 0.11, the Nash bot becomes the better choice (rest of the prior uniform).'),
  TODO('Hand calculation: Appendix A.4 (Bayes updates incl. the zero-likelihood case, predicted mix, best reply, exploitability, ex-ante Bayesian choice and threshold prior).'),

  H1('7. Evolutionary dynamics'),
  P('Let A[i, j] be the mean goal difference of bot i against bot j over the tournament (Table 3) and x the population shares. Fitness is fᵢ = (A x)ᵢ and the replicator equation is ẋᵢ = xᵢ (fᵢ − f̄), with f̄ = x · A x. Because the tournament is zero-sum between bots, A is antisymmetric and f̄ = x · A x = 0 for every x. A type grows exactly when it beats the current population on average. We integrate from uniform shares with Euler steps of 0.01 (`gtbots/replicator.py`).'),
  IMG(fig('replicator_t3.png'), 470, 242),
  CAPTION('Figure 1. Population shares under the replicator dynamics on the tournament matrix, from 1/7 each, first 3 time units (`results/tournament/shares.csv`; the run continues to t = 100 in `results/figures/replicator.png`, unchanged after t ≈ 4).'),
  P('Nash + critic grows to 99.98% of the population. Bayes + critic rises first (peak about 26% at t ≈ 0.35), while its prey, the scripted bots and PPO, are still common, then declines. Nash + critic\'s column of A is negative against every other bot, so it is a strict symmetric Nash equilibrium of the population game, and hence an evolutionarily stable strategy. No other pure type is an equilibrium, since each loses to Nash + critic.'),
  TODO('Hand calculation: Appendix A.5 (f̄ = 0 proof, fitness at the start, one Euler and one discrete step, comparison with the simulation, ESS check, three-type simplex, the rise and fall of Bayes + critic).'),

  H1('8. Experiments'),
  H2('8.1 Set-up'),
  B('Whole first-to-7 matches. Each bot plays half its matches as P1 and half as P2. Every match has its own seed, derived from a config file (`experiments/*.json`), and each bot has its own random stream.'),
  B('Same look-ahead for every Nash and Bayesian variant: 30 ticks, `hold`, LP solver. So in the commitment experiment the hold length is the only thing that changes.'),
  B('The env ends a point after 3,600 ticks (2 min) without a goal. Such a match is *cut off*: a level score is a draw, otherwise the leader wins, and cut-offs are reported separately.'),
  B('100 matches per pairing. Win rates have 95% Wilson intervals. Goal shares treat each goal as a trial, so they are approximate.'),
  H2('8.2 Commitment length'),
  commitTable,
  CAPTION('Table 2. Nash bot vs PPO and the scripted baseline, by hold length and scorer (100 matches each; `results/commitment/summary.csv`). s / match: the Nash bot\'s compute.'),
  H2('8.3 Round-robin tournament'),
  tourTable,
  CAPTION(`Table 3. Mean goal difference, row vs column, ${data.tour_matches} matches (100 per pairing), of which ${data.tour_cut} were cut off (\`results/tournament/\`). Nash and Bayes bots hold for 6 ticks.`),
  H2('8.4 Interpretation'),
  TODO('[To be written after the results analysis.] Points to cover: (1) Nash + critic vs PPO, 99/100 at 6 ticks and 97/100 at 14, with the same critic: equilibrium reasoning on PPO\'s own value network beats sampling PPO\'s actor. (2) Nash + heuristic is level with PPO (52% at 6 ticks, 35% at 14), with many cut-offs (48 and 39). (3) Longer commitment costs win rate and goal share for both scorers but halves the compute. (4) Check the first-to-7 formula of §5 against observed win rates (it predicts 99.7% from a 0.826 goal share). (5) Bayes + critic beats every non-Nash bot by more than Nash + critic does, but loses to Nash + critic by 2.97 goals: exploitation vs safety. (6) What the replays look like (the "less bot-like" claim). (7) Cut-offs: which pairings and why.'),

  H1('9. Limitations and what did not work'),
  B('**Short look-aheads are blind.** At 10 ticks nobody reaches the ball in the states we tried, all 144 cells are about equal and the equilibrium says nothing. Differences appear only from about 30 ticks.'),
  B('**The idle follow-up is flat at any length, and policy costs about 4× hold.** We use `hold`, which assumes both players keep their buttons for a second. The opponent does not, and the payoffs are only as good as that assumption.'),
  B('**The heuristic is a pilot.** Four first-to-1 matches per candidate; every candidate with player terms also had a heavier ball weight, so the comparison is confounded.'),
  B('**The critic learned from PPO\'s games**, so its opinion of a position reflects how PPO plays, not how the Nash bot does.'),
  B('**Worst-case play gives up exploiting weak opponents**, by design (§6).'),
  B('**Not real time.** One plan takes about 0.6 s, so the Nash bot cannot play live in the browser.'),
  B('**Cut-off matches** are not finished matches. Where they are common the win rates are softer than they look.'),

  H1('10. Repeatability'),
  P('Python is pinned by `uv.lock` (3.12). The game server is the bundle in `game/`, and `game/VERSION` names the game commit it was built from. Every experiment takes its seeds from a config and writes to `results/`. `results/run_all.sh` reruns everything: the commitment experiment (`uv run python -m experiments.commitment`), the tournament and replicator (`experiments.tournament_run`) and the snapshot matrices (`experiments.snapshots`). This report is rebuilt from those files by `report/tools/`. Replays of every match can be dropped onto the game\'s web page to watch them.'),

  H1('References'),
  ...[
    'Brown, N., Bakhtin, A., Lerer, A., & Gong, Q. (2020). Combining deep reinforcement learning and search for imperfect-information games. NeurIPS 33. arXiv:2007.13544.',
    'Brown, N., & Sandholm, T. (2018). Superhuman AI for heads-up no-limit poker: Libratus beats top professionals. Science, 359(6374), 418–424.',
    'Brown, N., & Sandholm, T. (2019). Superhuman AI for multiplayer poker. Science, 365(6456), 885–890.',
    'Fudenberg, D., & Tirole, J. (1991). Game theory. MIT Press.',
    'Hart, S., & Mas-Colell, A. (2000). A simple adaptive procedure leading to correlated equilibrium. Econometrica, 68(5), 1127–1150.',
    'Kuhn, H. W. (1953). Extensive games and the problem of information. In Contributions to the Theory of Games II, 193–216. Princeton University Press.',
    'Littman, M. L. (1994). Markov games as a framework for multi-agent reinforcement learning. ICML, 157–163.',
    'Schulman, J., Wolski, F., Dhariwal, P., Radford, A., & Klimov, O. (2017). Proximal policy optimization algorithms. arXiv:1707.06347.',
    'Shapley, L. S. (1953). Stochastic games. PNAS, 39(10), 1095–1100.',
    'Shoham, Y., & Leyton-Brown, K. (2009). Multiagent systems: Algorithmic, game-theoretic, and logical foundations. Cambridge University Press.',
    'Taylor, P. D., & Jonker, L. B. (1978). Evolutionary stable strategies and game dynamics. Mathematical Biosciences, 40, 145–156.',
    'von Neumann, J. (1928). Zur Theorie der Gesellschaftsspiele. Mathematische Annalen, 100, 295–320.',
    'Zinkevich, M., Johanson, M., Bowling, M., & Piccione, C. (2007). Regret minimization in games with incomplete information. NeurIPS 20.',
  ].map((r) => P(r, { run: { size: 20 } })),

  BREAK(),
  H1('Appendix A. Hand calculations'),
  P('Each calculation below was done by hand and checked against the code. The questions and the data they use are in the worksheet `report/hand_calculations.docx`.'),
  H2('A.1 Normal form: the snapshot game solved by hand'),
  P('The game is the critic-scored snapshot after 20 decisions (§3). Table A1 gives every payoff. The working finds the security levels, the best responses in the 2 × 2 sub-game, the dominated rows, the lower envelope by the graphical method and the equilibrium by indifference.'),
  fullMatrix,
  CAPTION('Table A1. Payoff to P1 for every action pair, critic scorer, snapshot after 20 decisions (seed 7, rounded to 3 decimals). Rebuilt by `uv run python -m experiments.snapshots` into `fixtures/snapshot_20.npz`.'),
  scan('A1_p1.jpg', 570, 760),
  scan('A1_p2.jpg', 580, 749),
  scan('A1_p3.jpg', 570, 755),
  CAPTION('Hand working A.1 (Shahmeer): (i) maximin and minimax, (ii) best responses, (iii) dominance, (iv) graphical method, (v) indifference: p = 0.6115, q = 0.6242, v = 0.0421, the same as the LP.'),
  P('**Corrections to the scan.** Page 1: P2\'s payoff is −(P1\'s payoff), not 1 − (P1\'s payoff). Page 2, column maxima: F is 0.180 and FK 0.113; the columns labelled "FB" and "BkJ" are FJ and BJK. Neither change affects the minimax (0.062, column "-"). Page 3, (iv): the line for column j is p · M[BK, j] + (1 − p) · M[BJK, j] = M[BJK, j] + p · (M[BK, j] − M[BJK, j]); the extra term written there is a slip, and the graph and the result use the correct line.', { run: { size: 20 } }),
  H2('A.2 Extensive form, information sets and recall'),
  TODO('[Insert: the game tree with P2\'s information set; values when P1 or P2 can see the other\'s move; the L/R recall example (pure, mixed and behavioural payoffs, optimal p).]'),
  H2('A.3 Repeated games: discounting'),
  scan('A3_p1.jpg', 580, 754),
  scan('A3_p2.jpg', 580, 369),
  CAPTION('Hand working A.3 (Saim): PPO\'s discount γ = 0.995 per decision: effective horizon 200 decisions (13.3 s), a goal 5 s ahead worth 0.687, a goal 200 decisions ahead worth 0.367, and v forever worth v / (1 − γ) = 8.42.'),
  H2('A.4 Bayesian payoffs and equilibrium check'),
  TODO('[Insert: Bayes updates for the three observation sequences, the predicted mix and best reply, the exploitability check, the ex-ante Bayesian choice and the threshold prior.]'),
  H2('A.5 Evolutionary calculation'),
  scan('A5_p1.jpg', 509, 760),
  scan('A5_p2.jpg', 512, 760),
  scan('A5_p3.jpg', 503, 760),
  scan('A5_p4.jpg', 510, 280),
  CAPTION('Hand working A.5 (Ali): proof that f̄ = 0, fitness at uniform shares, one Euler step (Δt = 0.1) and one discrete step (c = 8), comparison with the simulation, Nash + critic as a strict symmetric equilibrium and ESS, the three-type simplex, and why Bayes + critic rises and then falls.'),

  H1('Appendix B. Individual contributions'),
  T(['Member', 'Code', 'Report'], [
    ['Abdullah', 'Game and env server (look-ahead command, critic export), `env.py`, evaluator, Nash bot, scorers', 'Problem, design, look-ahead; information sets and recall; final report'],
    ['Saim', 'PPO and scripted bots, match runner, heuristic tuning', 'Repeated games'],
    ['Shahmeer', 'LP and regret-matching solvers, tests', 'Normal form'],
    ['Hasaan', 'Bayesian bot, belief convergence tests', 'Bayesian'],
    ['Ali', 'Tournament, replicator, commitment and tournament runs', 'Evolutionary'],
  ], [1400, 4626, 3000], { size: 19, firstColBold: true }),
  AFTER_TABLE(),
  P('The full log, with pull requests and commits, is in `CONTRIBUTING.md`.'),
];

const out = path.join(ROOT, 'report/report.docx');
build(children, out, 'Nash vs PPO: equilibrium play in a physics football game').then(() => console.log('wrote', out));
