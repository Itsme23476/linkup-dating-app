# How Linkup was built — the prompts

This app was built end-to-end with **Claude Code** through a series of plain-English prompts.
Below are the main prompts that drove the build, in order (debugging/"re-run the app" messages omitted).

### 1. The brief
> Create a full-stack clone of Tinder. A user should be able to: create a profile with pictures
> and a bio, swipe on people, and message the people they match with. Give me a fully detailed
> plan for exactly how we'll build it and how the logic works. For the profiles shown to each user,
> start with a random order — and later add a ranking system so people are more likely to be shown
> others they'll match with.

**Decisions:** Native mobile (iOS/Android). Build the functionality first with mock data, then set
up a real backend with sign-up where users can store their data.

### 2. Rename + profile fixes + plan advanced features
> The app looks good. First, some small changes: replace the "Tinder" branding with a brand-new
> name, and fix the profile image section so I can delete existing photos and upload new ones.
> Also, start planning out the advanced features we talked about.

**Decision:** the new app name is **Linkup**.

### 3. Plan the advanced features
> Give me the plan for how we can create those advanced features we discussed.

### 4. Stand up the backend
> Set up the fully functioning backend for the app using Supabase. Pop up the login so I can sign
> in to my account and authorize you.

### 5. Build the database
> Now that you're authorized, go and set up the fully functioning backend database.

### 6. Require sign-up
> Shouldn't the app require sign-up? Wire it up so the app uses the real backend.

### 7. Build the ranking engine
> Now let's build the advanced ranking features one by one:
> 1. Hard filters (mutual gender pref, age range, distance, not-already-swiped, not-blocked)
> 2. Proximity + activity
> 3. Reciprocity boost (surface people who already liked you)
> 4. Desirability (ELO)
> 5. Collaborative filtering ("people who liked who you liked also liked X")
> 6. Learned model (predict P(match) from swipe history)

### 8. Wire ranking into the app + realistic demo
> Is the ranking wired into the app too? Restart it so I can actively see it — and use real human
> photos instead of stock images for the demo profiles.

### 9. Design the onboarding flow
> I want an onboarding section: the user creates an account, sets up their profile, learns how to
> swipe right and left, then matches 100% with a self-identifying demo bot they can message, and
> onboarding finishes after they send a message. Analyze my plan — is it good, and what did I miss?

### 10. Build onboarding
> Your suggestions are great — implement them and build the onboarding section. Also remove the
> email-verification step.

---

*Built with [Claude Code](https://claude.com/claude-code).*
