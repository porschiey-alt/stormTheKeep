We are going to build a fun little web app "game" that will act as an onboarding experience for new programmers in a repo. 

The web app should be react, and leave plenty of space to generate art. It should be easy to run the first time without any issues, something like:

`npm i && npm run dev` 

The new programmer will use this to learn about a repo and get everything working within the repo. This app needs to be agnostic to any repo, and will require the downstream repo owners to setup some data for it to run properly.

The new programmer or person wanting to learn (called the "player") should advance through several levels by completeing quests. These levels and quests should be defined within the downstream repo this web-app in installed into. I imagine this web app will be installed as a git submodule, and look for these definitions in a predefined path in the parent repo

The player's progression will be saved locally in browser cache/local storage. As the player progresses, they should be unlocking and building their adventuring party, AKA "AI Agents". Once enough quests for one agent is complete, they unlock the next party member (agent) to join their adventuring party. 

The quests should teach the player how to utilize the repo within the context of the agent the quest is for. There should be quests for the following kinds of agents, in this order:

- "The Lorekeeper": Too tired to do this work himself, but more than happy to help tell you if you've done it correctly and answer questions about why/how. (Why is this piece of code connected to that one, why do we use this technology, etc). He teaches you about "R.P.I" (see below)
- "The Blacksmith": Helps you submit and create your PRs. You or others have sourced the code, but he'll help you publish it. He "battle tests" your code, ensuring it has tests and everything needed.
- "The Bored Guy": Now that you've learned enough about the repo and written enough of your own code, this agent will help you write more of the same. Has been studying unit tests and boiler plating all his life, and would honestly rather do the tedious work that others don't get joy out of. This agent should have quests that start having the player give some "boring" work that the player already understands how to do, such as unit tests and scaffolding. 
- "The Protoge": The player has gotten quite good at things, and getting assigned more work. Its time to bring on a new helper to learn under the expertise of the player. This party member will help the player by doing full feature asks and show the player how they can hand off work to other party members on their own (it finishes a feature and asks the bored guy to do the unit tests).
- "The Wizard": The lore keeper transforms. He's been there the whole time! He's an architect agent and an orchestrator, happy to help you delegate tasks and design features together. He teaches you about how to adapt your RPI to work with the entire party.


RPI = Research, Plan, Implement - the pattern all devs should partake when working on a bug or feature. 

References: "Champion's Program", https://engineering.block.xyz/blog/ai-assisted-development-at-block