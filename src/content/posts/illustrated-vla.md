---
title: "My VLA Completed 85% of Its Tasks With Its Eyes Closed"
description: "I built Flick, a small VLA with the same parts as pi0.5. A version of it with no camera scored as well as the one with a camera, and moving a bowl 8 cm proved it was remembering, not looking. Here is how a robot brain works, and five things building one taught me."
date: 2026-12-04
draft: false
---

> **What this post measures.** Flick is a small model I built to learn and to experiment on. It has the same parts as pi0.5 but is not pi0.5 and not a rival to it. Every result is from the LIBERO robot simulator. Numbers have 95% intervals, collected at the end with the method.

The robot in this test had no camera. It knew where its own arm was and which task it had, nothing else. On ten kitchen tasks it succeeded 85% of the time.

The same robot with a camera scored 82%.

Either the camera did nothing, or the test could not tell. It was the second, and finding out what the camera was really for is the first lesson below.

## Why I built my own robot brain

I wanted to test one idea: can a swarm of AI agents, anywhere from 6 to a few hundred of them, find where a robot breaks, and is it worth what they cost? A swarm burns through tries. My runs ended up at about 48,000 simulated robot episodes, about 230 hours of robot time. For that I needed a robot brain I could run that many times on my own Mac, retrain whenever I wanted, and change one part at a time to see why it failed.

Robot brains like that are vision-language-action models, VLAs. They take camera pictures and a sentence like "put the bowl on the plate" and write motor commands. A well-known one, pi0.5, has about 3 billion parameters. Running it 48,000 times is a real bill, and retraining it is out of reach.

So I built a small one with the same parts and called it Flick. It trains in 17 minutes on one rented GPU and decides in under a fifth of a second on my Mac. Over ten days and about $40, I trained 86 versions.

## What a VLA does in one decision

<figure class="viz"><div id="fig-pipeline" class="scroll"></div><figcaption>One Flick decision. The eyes run once. The hands run N times on the same cached tokens. The robot runs 5 of the 10 actions, then takes new pictures and a new state.</figcaption></figure>

Three ideas carry the design, and pi0.5 uses all three.

**The eyes and the hands are separate.** The eyes, a pretrained vision-language model (SmolVLM-256M), read the pictures and the sentence once per decision and are never trained. The hands, 23.4 million parameters, turn what the eyes saw into motion. Only the hands learn.

**The answer is a chunk, not one move.** Flick writes the next 10 moves at once, and the robot plays the first 5 before looking again.

**The hands draw the answer out of noise.** They start from random numbers and, in a few passes, shape them into what a human demonstrator did. This is flow matching.

<figure class="viz"><div id="fig-denoise3d"></div><figcaption>Real denoising paths from Flick, on a loop. Blue: 24 answers forming from noise. Orange: what the human demo did. Drag to rotate.</figcaption></figure>

By the last pass the 24 answers agree to within about 1.5 cm. I trained Flick on LIBERO, a simulator with 1,693 human demos across 40 tabletop tasks, and wrote down a guess before every test.

## Lesson 1: a high score does not tell you what it looks at

I built two more versions with Flick's exact hands. **Blind** sees no pictures, only the arm's position and the task. **Oracle** is told the exact position of every object, which no real camera could give. I guessed Blind 20%, Flick 60%, Oracle 90%.

<figure class="viz"><div id="fig-e3" class="scroll"></div><figcaption>Same hands, different eyes.</figcaption></figure>

They scored 85%, 82% and 87%. Maybe the scenes never change, so remembering is enough. To test that, I moved the object each task needs, such as the bowl in "put the bowl on the plate", 4 cm and then 8 cm from where it usually sits. A robot that looks should find the bowl in its new spot. A robot that remembers should reach for the old one.

| Object moved by | Blind | Flick | Oracle |
|---|---|---|---|
| Not moved | 90% | 100% | 97% |
| 4 cm | 53% | 56% | 64% |
| 8 cm | 3% | 5% | 27% |

Flick fell as far as Blind. Even Oracle fell, because LIBERO never starts the bowl more than about 2 cm from its usual spot, so its hands had never practised reaching anywhere else.

So does Flick not look at all? I broke it one part at a time, on 52 scenes it always passes:

| What I broke | Flick finished |
|---|---|
| Nothing | 100% |
| Wrist camera frozen | 0% |
| Front camera frozen | 15% |
| Pictures a quarter of a second late | 34% |
| Arm state a quarter of a second late | 95% |

It does look, all the time, to follow its own gripper. It does not look for the bowl. Where the bowl is, it memorised from demos that never moved it, and the benchmark could not tell the difference. Finding weaknesses like this on purpose is the job I built Flick for, and the subject of the next post.

## Lesson 2: it reads the sentence, but never learned to try again

I guessed 60% across LIBERO's four task groups. It scored 61.8%, my only right guess.

<figure class="viz"><div id="fig-e1" class="scroll"></div><figcaption>Flick on the four LIBERO task groups, 3 training seeds per bar. Dashed lines: averages other authors report for their models, under their own test rules.</figcaption></figure>

The sentence works. I gave Flick one task's scene with another task's sentence. It did the task the sentence named 84% of the time, and the scene's usual task 0 times in 300. I had guessed half.

Recovery does not. On the grocery tasks it scored 45%. In every failed video the arm closed its gripper next to the item, not around it, and carried on as if it had succeeded. The human demos never miss a grasp, so Flick never saw anyone try again.

## Lesson 3: three runs nearly fooled me

The textbook reason to draw actions from noise [7]: if demos go around an obstacle both left and right, a model that predicts one answer (regression) learns the average, straight into the obstacle. Flow matching picks a side. So I built that scene: a bottle between a bowl and a plate, half the demos going left.

<figure class="strip"><img src="/figures/illustrated-vla/two_way_success.png" alt="Front and wrist camera pictures from one run of the obstacle scene, start to finish" loading="lazy"><figcaption>The obstacle scene, one successful run, front and wrist camera from start to finish.</figcaption></figure>

With 3 trained models each, as many research papers do, flow matching won 88% to 64%. Training 7 more of each took 1.8 hours on a rented GPU, about $2.40, or 17 cents a model. With 10 each, the gap shrank to 6.6 points, too close to call.

<figure class="viz"><div id="fig-fooled" class="scroll"></div><figcaption>Left: 3 models per design, error bars over tries. Right: 10 per design, error bars over models.</figcaption></figure>

And regression never averaged into the bottle, in 4,200 runs. Every demo started from a slightly different scene, so the model never saw the same picture with two answers. Pan and colleagues argue across 28 benchmarks that these models do not win by capturing two ways [10].

What I took from this: three trained models can look like a clear win and be luck. I checked 15 robot-learning research papers. 5 trained 3 models per method, the other 10 did not say they trained more than one, and none trained more than 3. At 17 cents a model I could afford to check. Now when I read a paper, I look at how many trained models its results come from.

## Lesson 4: looking more often can make it worse

<figure class="viz"><div id="fig-e6" class="scroll"></div><figcaption>Top: success by how many moves the robot plays before looking again. Bottom: three ways to join chunks.</figcaption></figure>

Looking after every move instead of every 10 dropped success from 85% to 71% and made the motion 3.7 times jerkier, because each fresh guess disagrees a little with the last. Averaging the overlapping guesses, a trick from ACT [6], fixed it for Flick: 88%.

## Lesson 5: the time goes to plumbing, not the model

<figure class="viz"><div id="fig-e7" class="scroll"></div><figcaption>One decision on five platforms, median milliseconds.</figcaption></figure>

The rented GPU was the slowest place to run the hands: 67 ms, against 28 ms on my Mac and 22 ms in Chrome. It spent its time waiting for the CPU to hand it about 5,000 tiny jobs. On my Mac, half the eyes' time went to resizing the pictures.

## What I got wrong

| Question | My guess | What happened |
|---|---|---|
| What does the camera buy? | Blind 20, Flick 60, Oracle 90 | 85, 82, 87 |
| Does Flick use its cameras? | no | yes, for its gripper, not the bowl |
| Does it work at all? | 60% | 61.8% |
| Does it read the sentence? | half the time | 84% |
| Does flow matching beat regression? | by 30 points | too close to call |
| Where does the time go? | the model | launching GPU jobs, resizing pictures |

## What Flick is for now

In the next post, AI agents working alone, AI agents with a manager, random guessing and a classic optimiser each get one dollar to find the ways Flick fails. Then three of them take on pi0.5. [Read it here](/posts/red-team-swarm/).

After that, Flick becomes the robot I try to fix.

## How I measured it

| Part | Setup | Numbers |
|---|---|---|
| Simulator | LIBERO [8], Franka arm, 4 task groups of 10 tasks, 10 of the 50 standard scenes per task (as LeRobot and SmolVLA do) | 300 episodes per setting, Wilson 95% intervals |
| Model | Frozen SmolVLM-256M-Instruct eyes [5], 23.4M hands trained by flow matching [4] as in pi0 [1], state as text and noise level by adaptive normalisation as in pi0.5 [2], [3] | |
| Training | 20,000 updates of 64 demo moments, 50 demos per task, eyes' outputs stored once | about 17 min on one L4 per model |
| Moved object | Blind, Flick, Oracle, seed 0, LIBERO-Goal, one scene per task, object moved 4 cm (4 directions) and 8 cm (movable objects), 3 tries, overlapping moves dropped | 738 episodes. Flick minus Blind +2.3 points (-5.8 to +10.5), Oracle minus Flick +12.9 (+1.8 to +24.0). Bowl, bottle, plate start within 2.3 cm of their average spot |
| Breaking Flick | Seed 0, 52 Goal scenes it passes 5 of 5, 2 tries, cameras black or frozen (whole or half task), inputs 1 to 10 steps late, object moved mid-task | 104 episodes per condition. Every break at least 66 points down, except 1 or 2 steps late (-9 and -14) and late state alone (at most -5) |
| Obstacle scene | 100 scripted demos, 10 models per design, 1,000 episodes per design | Gap interval over models, not tries. The 7 extra models per design: 1.8 h of a g6.4xlarge at $1.32/h on demand, about $2.40 for 14 models with their tests (runtime times list price, not a bill) |
| Paper survey | How many trained models per method the main results come from, read from each paper on arXiv, Dec. 3, 2026 | 3 models: Diffusion Policy [7], ACT [6] (simulation, 1 on real robots), robomimic [9], 3D Diffusion Policy (2403.03954), Pan et al. [10]. One model or not stated: pi0 [1], pi0.5 [2], OpenVLA (2406.09246), Octo (2405.12213), OpenVLA-OFT (2502.19645), SmolVLA [14], BAKU (2406.07539), RDT-1B (2410.07864), Consistency Policy (2405.07503), VQ-BeT (2403.03181). Only 3D Diffusion Policy's error bars are over trained models |
| Timing | Medians of 30 to 40 calls, AWS L4, Apple M4 Max, Chrome | |
| Cost | 86 models, about 22,000 episodes | about $40 of L4 time, Mac and browser free |
| Not measured | Real robots, the full 50-scene test, fine-tuning the eyes (most of SmolVLA's lead, 87.3% [14] against 61.8%) | |

## Code, data and credits

Others have explained VLAs well: kuant.space walks through pi0.7 at full size [11], zero2robot builds a tiny VLA in a 43-chapter course [12], and vla-from-scratch builds one and tests it on LIBERO [13]. This post adds one design taken apart piece by piece with the same hands, with intervals over trained models and the cost of every run.

Weights: Flick's trained hands (the LIBERO-Goal model used throughout this post and the next) are on Hugging Face at [ramkrzy/flick-libero-goal](https://huggingface.co/ramkrzy/flick-libero-goal), under CC BY-NC-SA 4.0, with a model card that says what they were trained on and how to load them. The eyes are the public SmolVLM-256M-Instruct and are not included.

<p class="credit">Simulator images on this page are licensed CC BY-NC-SA 4.0. They are rendered from LIBERO (Liu et al., code MIT, demos CC BY 4.0) and can show object models from the HOPE dataset by NVIDIA (CC BY-NC-SA 4.0). SmolVLM-256M-Instruct is Apache-2.0. Other models' scores are as reported by their authors.</p>

## References

[1] K. Black et al., "π0: A vision-language-action flow model for general robot control," in Proc. RSS, 2025. arXiv:2410.24164.

[2] Physical Intelligence et al., "π0.5: a vision-language-action model with open-world generalization," arXiv:2504.16054, 2025.

[3] Physical Intelligence, "openpi," GitHub repository. https://github.com/Physical-Intelligence/openpi

[4] Y. Lipman et al., "Flow matching for generative modeling," in Proc. ICLR, 2023. arXiv:2210.02747.

[5] A. Marafioti et al., "SmolVLM: Redefining small and efficient multimodal models," arXiv:2504.05299, 2025.

[6] T. Z. Zhao, V. Kumar, S. Levine, and C. Finn, "Learning fine-grained bimanual manipulation with low-cost hardware," in Proc. RSS, 2023. arXiv:2304.13705.

[7] C. Chi et al., "Diffusion policy: Visuomotor policy learning via action diffusion," in Proc. RSS, 2023. arXiv:2303.04137.

[8] B. Liu et al., "LIBERO: Benchmarking knowledge transfer for lifelong robot learning," in Proc. NeurIPS Datasets and Benchmarks, 2023. arXiv:2306.03310.

[9] A. Mandlekar et al., "What matters in learning from offline human demonstrations for robot manipulation," in Proc. CoRL, 2021. arXiv:2108.03298.

[10] C. Pan et al., "Much ado about noising: Dispelling the myths of generative robotic control," in Proc. ICLR, 2026. arXiv:2512.01809.

[11] kuant.space, "π0.7 inference." https://www.kuant.space/pi/ (accessed Nov. 16, 2026).

[12] kaushikb11, "zero2robot," GitHub repository. https://github.com/kaushikb11/zero2robot (accessed Nov. 16, 2026).

[13] FanFeast, "vla-from-scratch," GitHub repository. https://github.com/FanFeast/vla-from-scratch (accessed Nov. 16, 2026).

[14] M. Shukor et al., "SmolVLA: A vision-language-action model for affordable and efficient robotics," arXiv:2506.01844, 2025.
