# Design

## Context

launchd runs the hub as the owner and starts it again whenever it stops. Installing a service needs a password, and stopping a process of one's own does not.

## Decisions

**A copy inside the project's folder.** Each deploy makes `live/<time>` with its own packages and build, and `live/current` is a link to the one in use. Changing a link is a single step, so the hub finds a complete version whenever it starts. Running straight from the checked-out files would be simpler still, but any restart would then load whatever is being edited.

**Files as they are, not as committed.** A deploy copies what Git has or would add, so a change can be seen on the frame before it is committed. The health check says so.

**The data and settings stay where they are.** `data` and `config.json` in each copy are links to the real ones. The hub finds them as before, and so do versions from before this change.

**Try first.** The new version starts on a free port with a copy of the data. This finds broken builds, wrong settings and data from a newer version while the hub goes on running. An upgrade of the data is rehearsed on the copy too.

**Going back.** The version before stays in `live`. If the new one fails after all, the link is put back. The data is not, because that could lose what the family has just entered. The message names the copy to use.

**Copies of the data.** Each deploy makes one. The last five are kept, and the last one in each earlier format, since that is the one an older branch needs.

## Risks

- A deploy can put unchecked code on the frame. That is the owner's choice, and the previous version is one deploy away.
- Trying a version retrieves the weather and calendars once more.
