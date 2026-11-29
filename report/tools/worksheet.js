// Builds report/hand_calculations.docx.  From the repository root:
//   PYTHONPATH=. uv run python report/tools/make_data.py && node report/tools/worksheet.js
const path = require('path');
const { P, H1, H2, H3, B, N, HINT, TODO, BREAK, CAPTION, T, AFTER_TABLE, build, TITLE } = require('./lib');
const data = require('./data.json');
const ROOT = path.resolve(__dirname, '../..');

const A = ['-', 'K', 'J', 'JK', 'B', 'BK', 'BJ', 'BJK', 'F', 'FK', 'FJ', 'FJK'];
const f3 = (v) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(3);
const f2 = (v) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(2);
const fullMatrix = T(['P1 \\ P2', ...A], data.M.map((r, i) => [A[i], ...r.map(f3)]), [626, ...A.map(() => 700)], { size: 16, firstColBold: true });
const short = { 'nash-heuristic-6': 'Nash-H', 'nash-critic-6': 'Nash-C', 'bayes-critic-6': 'Bayes-C', ppo: 'PPO', baseline: 'Baseline', rusher: 'Rusher', camper: 'Camper' };
const tnames = data.tour[0].slice(1);
const tourTable = T(['row vs column', ...tnames.map((n) => short[n])],
  data.tour.slice(1).map((r) => [short[r[0]], ...r.slice(1).map((v) => f2(+v))]),
  [1250, ...tnames.map(() => 1110)], { size: 18, firstColBold: true });

let n;
const children = [
  TITLE('Hand calculations: questions and guide'),
  P('Game Theory semester project (Nash vs PPO). Every number here comes from the project\'s own data: the snapshot game in `fixtures/snapshot_20.npz`, the tournament in `results/tournament/` and the commitment experiment in `results/commitment/`. Each answer goes into Appendix A of `report/report.docx` (A.1–A.5).'),
  H2('How to use this'),
  B('Work each problem on paper and show every step: the marks are for the method, so a correct number with no working is worth little.'),
  B('Keep 3 decimals during the working and round only at the end. The matrix is already rounded to 3 decimals, so your answers may differ from the code\'s in the 4th decimal.'),
  B('The blue boxes are hints. Read them only when you are stuck.'),
  B('The answer key is on the last pages. Use it only to **check** an answer you have finished.'),
  TODO('The original brief (PDF) was not available when this was written, so the problems follow the marking plan recorded in docs/GAME_THEORY_PROJECT.md. Check A.2 Q4 and A.5 Q3 against the brief\'s own example and formula.'),
  P('**Action labels** (each player\'s own view): `-` stand, `B` back (towards your own goal), `F` forward, `J` jump, `K` kick, combined as in FJK = forward + jump + kick. Rows are P1\'s actions, columns P2\'s, and every entry is P1\'s payoff. The game is zero-sum, so P2 gets the negative.'),

  BREAK(),
  H1('A.1 Normal form: solve a real decision by hand'),
  P('**Context.** A real match (seed 7): P1 has been running forward and P2 standing still for 20 decisions. The Nash bot builds the 12 × 12 game below. Each cell plays that pair of actions forward for one second and scores the end position with the PPO critic.'),
  fullMatrix,
  CAPTION('Table A1. P1\'s payoff for each action pair (critic scorer, snapshot after 20 decisions).'),
  H3('Questions'),
  ...(n = N(), [
    n('**Pure security levels.** For each row write its minimum, and for each column its maximum. Find P1\'s maximin value and action, and P2\'s minimax value and action. Is there a pure-strategy Nash equilibrium (a saddle point)? Explain why or why not.'),
    n('**Best responses.** In the 2 × 2 sub-game with rows BK, BJK and columns JK, FJK, mark P1\'s best response to each column and P2\'s best response to each row. Show that no cell is a best response for both players.'),
    n('**Dominance.** Remove dominated rows from the full game, one step at a time, saying which row dominates which. (a) Show that BK strictly dominates every row that begins with stand or F (8 rows). (b) Show that BJK strictly dominates BJ. (c) Show that BK only *weakly* dominates B: in which column are they equal? Explain why removing B is still safe here.'),
    n('**Graphical method.** P1 now mixes BK with probability p and BJK with 1 − p. For each of P2\'s 12 columns write P1\'s expected payoff as a line in p. Sketch the lines for p in [0, 1] (at least JK, FJK, K, BJK, FK and "-"). Mark the lower envelope and its highest point. Which two columns cross there?'),
    n('**Indifference.** Solve the 2 × 2 game {BK, BJK} × {JK, FJK} exactly: find P1\'s p that makes P2 indifferent, P2\'s q (probability of JK) that makes P1 indifferent, and the value v. Compare with the LP solver: p = 0.6115, q = 0.6242, v = 0.0421.'),
  ]),
  HINT('Q1: maximin = max over rows of (row min); minimax = min over columns of (column max). A saddle point exists only if the two are equal.'),
  HINT('Q3(a): compare BK\'s smallest entry with the largest entry in all eight of those rows together. If BK\'s minimum is bigger, it beats them everywhere at once.'),
  HINT('Q3(c): weak dominance can remove equilibria in general. Here it is safe because B is never strictly better than BK, so removing it cannot change the value.'),
  HINT('Q4: column j\'s line is p · M[BK, j] + (1 − p) · M[BJK, j]. P2 picks the lowest line, so P1\'s guaranteed payoff is the lower envelope, and P1 picks the p at its peak. The peak is where a rising line meets a falling one.'),
  HINT('Q5: P2 is indifferent when p · 0.065 + (1 − p) · 0.006 = p · 0.004 + (1 − p) · 0.102. P1 is indifferent when q · 0.065 + (1 − q) · 0.004 = q · 0.006 + (1 − q) · 0.102.'),

  BREAK(),
  H1('A.2 Extensive form, information sets and recall'),
  P('**Context.** A single decision is a simultaneous move. Drawn as a tree, one player moves first and the other moves without seeing that choice. Use the 2 × 2 game from A.1:'),
  T(['P1 \\ P2', 'JK', 'FJK'], [['BK', '0.065', '0.004'], ['BJK', '0.006', '0.102']], [1500, 1500, 1500], { firstColBold: true }),
  AFTER_TABLE(),
  H3('Questions'),
  ...(n = N(), [
    n('**Tree.** Draw the extensive form: P1 chooses BK or BJK, then P2 chooses JK or FJK, with P1\'s payoff at each of the four leaves. Draw P2\'s information set (a dashed line round P2\'s two nodes). Write the strategy sets of both players. One sentence: the induced normal form of this tree is the A.1 2 × 2 table, so its equilibrium is the same.'),
    n('**Perfect information, P2 sees P1.** Remove the information set, so P2 sees P1\'s move. Solve by backward induction. What does P1 get now? How many pure strategies does P2 have now?'),
    n('**Perfect information, P1 sees P2.** Redraw with P2 moving first and P1 seeing it. Solve by backward induction. Put the three values (P2 sees, simultaneous, P1 sees) in order and explain in one or two sentences what the gaps measure.'),
    n('**Recall: the L/R example.** A player decides twice, each time L or R. Payoffs: LL 1, LR 8, RL 6, RR 2. (a) With perfect recall (it knows it is at its second decision and remembers its first), list the pure strategies and find the best payoff. (b) Now suppose it *cannot tell its two decisions apart*: both decision nodes are in one information set. What are the pure strategies now? What does the mixed strategy "50% always-L, 50% always-R" earn, and what is the best mixed strategy? (c) A behavioural strategy flips a coin with P(L) = p at each decision. Write the expected payoff E(p) as a polynomial in p, evaluate it at p = 0.5, and find the p that maximises it. (d) Show that no p reproduces the distribution "50% LL, 50% RR". (e) State Kuhn\'s theorem and say which assumption fails in (b).'),
    n('**Our bots.** Do the Nash bot and the PPO bot have perfect or imperfect recall? Are their strategies mixed or behavioural? Using Shapley\'s result on stochastic games, explain why this costs them nothing in this game. (Two or three sentences.)'),
  ]),
  HINT('Q2: with perfect information P2 picks, at each of P1\'s moves, the column that is worst for P1. P1 then picks the move whose worst case is best. P2\'s strategy now says what to do after each of P1\'s moves, so count the combinations.'),
  HINT('Q4(c): E(p) = p² · 1 + p(1 − p) · 8 + (1 − p)p · 6 + (1 − p)² · 2. Expand, then set dE/dp = 0.'),
  HINT('Q4(d): you would need p² = ½ and (1 − p)² = ½ (so P(LL) = P(RR) = ½) and p(1 − p) = 0 (so LR never happens). Can all three hold?'),

  BREAK(),
  H1('A.3 Repeated games: discounting'),
  P('**Context.** The PPO bot discounts future rewards by γ = 0.995 per decision, and it makes 15 decisions per second. v = 0.0421 is the value of the A.1 game.'),
  H3('Question'),
  ...(n = N(), [
    n('**Discounting.** (a) What is the PPO bot\'s effective horizon 1/(1 − γ), in decisions and in seconds? (b) What is a goal worth 5 s from now, as a fraction of a goal now? (c) What is a goal 200 decisions away worth? (d) What is the discounted value of earning v at every decision forever?'),
  ]),
  HINT('(d): v + γv + γ²v + … is a geometric series.'),

  BREAK(),
  H1('A.4 Bayesian payoffs and equilibrium check'),
  P('**Context.** The Bayesian bot does not know its opponent\'s type: PPO, rusher (always runs at the ball) or camper (holds a spot near its own goal). It starts from the uniform prior (⅓, ⅓, ⅓). Each type gives a probability for every action the opponent might take. PPO uses its network\'s softmax. The scripted types play their chosen move with probability 0.95 and 0.0045 on each of the other 11 moves. These are the real values at the first decision of the snapshot match, from P2\'s view:'),
  T(['Observed move b', 'P(b | PPO)', 'P(b | rusher)', 'P(b | camper)'], [
    ['- (stand)', '0.0412', '0.0045', '0.0045'],
    ['F (forward)', '3 × 10⁻¹³ (treat as 0)', '0.95', '0.0045'],
    ['B (back)', '0.0779', '0.0045', '0.95'],
    ['BJK', '0.1984', '0.0045', '0.0045'],
  ], [2300, 2400, 2163, 2163], { firstColBold: true }),
  AFTER_TABLE(),
  P('Assume these likelihoods stay the same for the next few decisions. They change very little over the first 20.'),
  P('PPO\'s predicted mix at decision 20 (the A.1 state), over the 12 actions in A.1\'s order (-, K, J, JK, B, BK, BJ, BJK, F, FK, FJ, FJK):'),
  P('q_PPO = (0.0653, 0.1828, 0.0737, 0.1644, 0.0752, 0.0764, 0.0430, 0.1796, 0, 0, 0.0496, 0.0899)', { para: { alignment: 'center' } }),
  H3('Questions'),
  ...(n = N(), [
    n('**Bayes\' rule.** Write the update rule. Starting from the uniform prior, compute the belief after each move of these sequences: (a) -, -, - (what really happened in the match); (b) B, B, BJK; (c) F, B.'),
    n('**The zero problem.** In (c), what happens to the belief in PPO after F, and can it ever recover? The bot keeps every type at 10⁻⁶ or more. Why is that needed, and what does it cost?'),
    n('**Prediction and best reply.** With belief (1, 0, 0), the predicted mix is q_PPO. Using Table A1, compute (M q)ₐ for rows B, BK, BJ and BJK. Which is the best reply? Repeat for belief (½, 0, ½) PPO/camper. The camper\'s mix is 0.95 on B and 0.0045 elsewhere, so first write q = ½ q_PPO + ½ q_camper.'),
    n('**Equilibrium check.** (a) Is your best reply from Q3 a best response to q? (b) Is it part of a Nash equilibrium of the matrix game? Find the opponent\'s best response to it, the payoff it is held to, and compare with v from A.1. The difference is its exploitability. (c) How much does the Nash mix (0.6115 BK, 0.3885 BJK) earn against q_PPO? (d) In two sentences, what does the Bayesian bot gain and risk compared with the Nash bot?'),
    n('**Ex-ante Bayesian game (tournament data).** You choose one bot before the match, and Nature draws the opponent from a prior over {PPO, rusher, camper}. Payoffs are mean goal differences from the tournament (Table A5): Nash-C vs PPO 5.51, vs rusher 6.78, vs camper 6.23; Bayes-C: 6.19, 7.00, 6.41; PPO: 0.00, 6.83, 6.47. Compute each bot\'s expected payoff under priors (⅓, ⅓, ⅓), (0.8, 0.1, 0.1) and (0, ½, ½), and say which bot to choose in each case.'),
    n('**Threshold.** Now let the opponent be a Nash-C bot with probability μ and otherwise drawn uniformly from {PPO, rusher, camper}. Nash-C vs itself is 0 and Bayes-C vs Nash-C is −2.97. Find the μ above which Nash-C is the better choice.'),
  ]),
  HINT('Q1: posterior(t) = prior(t) × P(b | t), then divide by the sum over the three types. Do one move at a time; each posterior is the next prior.'),
  HINT('Q3: (M q)ₐ = Σⱼ M[a, j] · q[j], a dot product of row a of Table A1 with q. Columns F and FK have q = 0, so skip them.'),
  HINT('Q4(b): the opponent\'s best response to a pure row is that row\'s smallest entry. Exploitability = v − (that entry).'),
  HINT('Q6: E[Nash-C] = (1 − μ) · a and E[Bayes-C] = (1 − μ) · b − 2.97 μ, where a and b are the uniform-prior answers from Q5. Set them equal.'),

  BREAK(),
  H1('A.5 Evolutionary calculation'),
  P('**Context.** The tournament (100 first-to-7 matches per pairing) gives the payoff matrix of mean goal difference A[i, j], row vs column. Nash and Bayes bots hold each action for 6 ticks.'),
  tourTable,
  CAPTION('Table A5. Tournament payoff matrix (`results/tournament/tournament_matrix.csv`).'),
  P('Replicator dynamics: fitness fᵢ = (A x)ᵢ, mean fitness f̄ = x · A x. Continuous rule ẋᵢ = xᵢ (fᵢ − f̄), integrated by Euler steps xᵢ ← xᵢ + Δt · xᵢ (fᵢ − f̄). Discrete rule xᵢ ← xᵢ (fᵢ + c) / (f̄ + c), with c = 1 − min A = 8 so that every shifted payoff is positive.'),
  H3('Questions'),
  ...(n = N(), [
    n('**Antisymmetry.** Show that A is antisymmetric (A = −Aᵀ) and prove that then x · A x = 0 for every x. What does that make the replicator equation simplify to?'),
    n('**Fitness at the start.** With uniform shares xᵢ = 1/7, compute every fᵢ. Which types grow and which shrink at first?'),
    n('**One step each.** From uniform shares, take (a) one Euler step with Δt = 0.1 and (b) one discrete step. Check that each new share vector sums to 1.'),
    n('**Compare with the simulation.** The code takes 10 Euler steps of 0.01 to reach t = 0.1. It gets Nash-H 0.1457, Nash-C 0.2174, Bayes-C 0.1953, PPO 0.1448, Baseline 0.1125, Rusher 0.0809, Camper 0.1035. Why do your one-step answers differ slightly from these?'),
    n('**Stability.** Treat A as a symmetric game between bot types. Show that Nash-C is a strict symmetric Nash equilibrium, and therefore an ESS. Show that no other pure type is an equilibrium.'),
    n('**Three types.** Restrict A to Nash-C, Bayes-C and PPO. Sketch the simplex (a triangle with one type at each corner), draw the direction of motion along each edge, and say where every interior starting point ends up.'),
    n('**Interpret.** Figure 1 in the report shows Bayes-C rising first, peaking around 26%, then dying out. Using your fitness values, explain why it rises first and why it falls later.'),
  ]),
  HINT('Q1: x · A x = Σᵢ Σⱼ xᵢ A[i, j] xⱼ. Swap the names i and j and use A[j, i] = −A[i, j]: the sum equals its own negative.'),
  HINT('Q2: with uniform x, fᵢ is the row sum of A divided by 7.'),
  HINT('Q5: a symmetric NE means no type does better against Nash-C than Nash-C does against itself (0). Look at Nash-C\'s column. Strict means every other type does strictly worse.'),
  HINT('Q7: a type\'s fitness depends on the current population. Bayes-C\'s best opponents (PPO and the scripted bots) are common at first and disappear later.'),

  BREAK(),
  H1('Answer key (check only after solving)'),
  P('Computed by the code on the same rounded numbers. Small differences in the 4th decimal are rounding.'),
  H3('A.1'),
  B('Q1: maximin 0.004 (BK); minimax 0.062 (column "-"); 0.004 < 0.062, so there is no saddle point.'),
  B('Q2: P1 best responds BK to JK and BJK to FJK; P2 best responds FJK to BK and JK to BJK. The best responses cycle, so no cell is a best response for both.'),
  B('Q3: the largest entry in the 8 stand/forward rows is −0.060 (J vs FJ), and BK\'s smallest is 0.004. BK = B in column F (both 0.038) and BK > B everywhere else.'),
  B('Q4/Q5: JK and FJK cross. p = 0.096/0.157 = 0.6115 (BK), q = 0.098/0.157 = 0.6242 (JK), v = 0.0421.'),
  H3('A.2'),
  B('Q2: P2 sees P1 → 0.006 (P1 plays BJK; P2 has 4 pure strategies). Q3: P1 sees P2 → 0.065 (P2 plays JK). Order: 0.006 ≤ 0.0421 ≤ 0.065.'),
  B('Q4: (a) 4 pure strategies, best LR = 8. (b) Only always-L and always-R; 50/50 → 1.5; best mixed → 2 (always R). (c) E(p) = −11p² + 10p + 2; E(0.5) = 4.25; max at p = 5/11 ≈ 0.4545, E = 4.2727.'),
  H3('A.3'),
  B('(a) 200 decisions = 13.3 s; (b) 0.995⁷⁵ = 0.687; (c) 0.995²⁰⁰ = 0.367; (d) v/(1 − γ) = 200v = 8.42.'),
  H3('A.4'),
  B('Q1: (a) (0.8207, 0.0896, 0.0896) → (0.9767, 0.0117, 0.0117) → (0.9974, 0.0013, 0.0013). (b) (0.0755, 0.0044, 0.9202) → (0.0067, 0.0000, 0.9933) → (0.2287, 0.0000, 0.7713). (c) (0, 0.9953, 0.0047) → (0, 0.5, 0.5).'),
  B('Q3: belief (1, 0, 0): B 0.0596, BK 0.0676, BJ 0.0092, BJK 0.0183, so BK. Belief (½, 0, ½): B 0.0681, BK 0.0775, BJ 0.0042, BJK 0.0114, so BK.'),
  B('Q4: BK is held to 0.004 (by FK or FJK). Exploitability 0.0421 − 0.004 = 0.038. The Nash mix earns 0.0485 against q_PPO.'),
  B('Q5: uniform: Nash-C 6.173, Bayes-C 6.533, PPO 4.433. (0.8, 0.1, 0.1): 5.709, 6.293, 1.330. (0, ½, ½): 6.505, 6.705, 6.650. Bayes-C is best in all three.'),
  B('Q6: μ* = 0.36 / 3.33 = 0.108.'),
  H3('A.5'),
  B('Q2: f = Nash-H 0.680, Nash-C 4.586, Bayes-C 3.654, PPO 0.830, Baseline −1.756, Rusher −5.251, Camper −2.743; f̄ = 0.'),
  B('Q3: (a) Euler Δt = 0.1: 0.1526, 0.2084, 0.1951, 0.1547, 0.1178, 0.0678, 0.1037. (b) Discrete (c = 8): 0.1550, 0.2247, 0.2081, 0.1577, 0.1115, 0.0491, 0.0939.'),
  B('Q5: Nash-C\'s column is (−4.63, 0, −2.97, −5.51, −5.98, −6.78, −6.23): every other type does strictly worse against Nash-C than Nash-C does against itself.'),
  B('Q6: Nash-C beats both other types and Bayes-C beats PPO, so every edge flows towards Nash-C, and every interior point ends at the Nash-C corner.'),
];

const out = path.join(ROOT, 'report/hand_calculations.docx');
build(children, out, 'Hand calculations: questions and guide').then(() => console.log('wrote', out));
