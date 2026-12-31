# Setting up the hub and the frame

## 1. Prepare the Mac

**Keep it running.** These stop the Mac from sleeping and start it again after a power cut:

```sh
sudo pmset -a sleep 0
sudo pmset -a autorestart 1
```

The display attached to the Mac, if any, can still sleep.

**Decide about FileVault.** Check it with `fdesetup status`. When FileVault is on, a Mac that restarts waits for someone to enter a password before anything runs, the hub included. Choose one:

- Leave it on, and enter the password after each power cut or restart. Your files stay protected if the Mac is stolen.
- Turn it off in System Settings > Privacy & Security, so the hub always comes back by itself. Anyone who takes the Mac could then read its files.

**Reserve its address.** In your router's settings, find DHCP reservations (sometimes called static leases) and reserve the Mac's current address. This shows that address for a wired connection or Wi-Fi, usually one of these two:

```sh
ipconfig getifaddr en0
ipconfig getifaddr en1
```

## 2. Install the hub

Install Node.js 24 or later, for example with `brew install node`. Clone the repository into a folder such as `~/family-hub`. Avoid Desktop, Documents and Downloads, because macOS restricts background services there.

In the repository:

```sh
npm ci
cp config.example.json config.json
open -e config.json
npm run build
npm start
```

Set your own location and time zone when the file opens, and save it before you go on.

On your phone, connected to the home Wi-Fi, open `http://ADDRESS:8080`, using the Mac's address. If the page does not load, the Mac's firewall may be blocking it. Check it and allow Node:

```sh
/usr/libexec/ApplicationFirewall/socketfilterfw --getglobalstate
sudo /usr/libexec/ApplicationFirewall/socketfilterfw --add "$(realpath "$(which node)")"
sudo /usr/libexec/ApplicationFirewall/socketfilterfw --unblockapp "$(realpath "$(which node)")"
```

Leave the hub running for the next sections. When it is to start by itself, as set up in section 6, press Control-C first.

## 3. Add calendars

**Open the phone page.** On the home Wi-Fi, open `http://ADDRESS:8080/manage` on a phone, using the Mac's address. The Mac's local name works too, and doesn't change if the address does. This shows it:

```sh
echo "http://$(scutil --get LocalHostName).local:8080/manage"
```

Add the page to your phone's home screen to find it again. Anyone on your home network can open it and make changes, without a password. Until there are calendars, the frame shows this address too.

**Add a calendar.** Touch Calendars, enter the calendar's address and touch Continue. The hub checks that the address leads to a calendar and suggests a name, which you can change. The page works on a computer as well, where copying an address is often easier. The next two paragraphs say where to find one.

**Google calendars.** On a computer:

1. Open [Google Calendar](https://calendar.google.com), then Settings (the gear) > Settings.
2. Under "Settings for my calendars", choose the calendar, then "Integrate calendar".
3. Copy the "Secret address in iCal format".

Anyone with that address can read the whole calendar, so treat it like a password. Don't paste it into chats. If it gets out, choose Reset beside it. Then touch the calendar on the phone page, choose "Replace address" and enter the new one. Some work and school accounts don't offer a secret address, and those calendars can't be added.

**Sports and other calendars.** Look on the team's or league's site for "Subscribe", "Sync" or "iCal", and copy the link's address. It usually starts with `webcal://` or ends in `.ics`. A downloaded file won't work, because it never updates.

**Change or remove a calendar.** Touch it in the list. The page never shows a saved address, because anyone on your Wi-Fi could copy it. It shows the site and what the calendar calls itself, to tell calendars apart. To add a calendar again after removing it, you need its address.

If the same invitation is on several calendars, it appears once, under the one listed first.

**What others can see.** Anyone on your home network can open the hub and read event titles, times and places. Descriptions, guests and calendar addresses are never sent. If visitors use your Wi-Fi, give them a guest network.

**Where they appear.** Today's events are on Home. Our Week shows seven days, starting today. Touch a day to see everything on it.

**See another week.** To check how a particular week looks, give its first day:

```sh
npm run preview -- 2026-08-30
```

Then open <http://localhost:5174>. It uses your real calendars, and the usual hub keeps running. It starts without meals and people. Whatever you change in it is gone when it stops, so you can try things without changing your own. The forecast is today's, because past ones aren't available.

**How quickly changes appear.** The hub checks every 10 minutes, but each service decides when to update its feed. Google's can take longer than its own app.

## 4. Add the family

Events show whose they are by color, once the hub knows who is in the family.

**Add people.** On the phone page from section 3, touch People, and add everyone with a color. There are six colors and nobody shares one, so the list holds six people. The frame shows changes within a minute.

**Link calendars.** Touch Calendars and then a calendar, and choose whose events they are. All events of a linked calendar are that person's, whatever their titles say. Leave calendars that several people share linked to nobody.

**Name people in titles.** On a calendar that is linked to nobody, events belong to everyone whose name is in the title:

| Title | Whose it is |
| --- | --- |
| Reese FCW game | Reese's |
| Reese & Colby dentist | Both |
| REESE'S recital | Reese's |
| Noah's party | Not Noa's, because only whole names count |
| Movie night | Nobody's, so it shows its calendar's name |

The name has to be as it is in the list. Nicknames don't count. A name that is also a word, such as Will or May, can match by mistake. Linking the calendar to someone avoids it, because titles then don't count.

An event on several calendars belongs to the people of all those that are linked.

**See one person's week.** Our Week lists everyone at the bottom. Touch a name to see only that person's events, and touch it again to see everyone's. The frame also goes back to everyone's when it returns to Home.

## 5. Plan dinners and tasks

**List your meals on a phone.** Open the phone page from section 3, which starts with Meals.

**Choose dinners on the frame.** On Our Week, touch a day and then Dinner. You can plan today and the next six days. Home shows today's dinner below the events. When a meal is removed from the list, days that already have it keep it.

**Set up tasks on a phone.** On the phone page, touch Tasks and then Add a task. Choose when it is due: on a date, every day, on days of the week, or every month. A task can also have no due date, and then it stays on the list until it is done. Above the buttons, the form repeats all of it in words, with the next date.

- **Who does it** can be one person, anyone, or several who take turns. For turns, touch people in their order. Weekly turns change on Sunday, and monthly ones on the 1st.
- **If it isn't done that day,** a task is dropped and starts fresh, or it stays on the list as overdue. An overdue task stays with whoever missed it, even when the next person's turn has started.

For example, to have the kids take turns with the trash on Sunday evenings, choose "On days of the week", Sunday, Evening and then "Take turns".

**Check tasks off on the frame.** Home and the Tasks screen list what is due today and what has no due date. Touch a task when it is done, and touch it again to undo that. Phones can't check tasks off.

The dog celebrates each finished task, and more so the last one. To have it only sit there, without confetti, turn on Android's **Remove animations** setting, under Accessibility.

**Back it up.** The meals, dinners, tasks, people and calendars are kept in `data/hub.db` and nowhere else. This copies them, even while the hub runs:

```sh
(umask 077 && sqlite3 data/hub.db ".backup $HOME/family-hub-$(date +%F).db")
```

The copy holds the secret addresses of your calendars, so treat it like a password too. The first part of the command keeps other accounts on the Mac from reading it. They can't open the `data` folder either.

Time Machine covers the file too, if it covers this folder. To go back to a copy, stop the hub, put the copy in place and start the hub again. These are the commands once it starts automatically, as set up in the next section:

```sh
sudo launchctl bootout system/com.familyhub.hub
rm -f data/hub.db data/hub.db-wal data/hub.db-shm
cp ~/family-hub-DATE.db data/hub.db
sudo launchctl bootstrap system /Library/LaunchDaemons/com.familyhub.hub.plist
```

If the hub cannot read the file, it stops, says so in its log and leaves the file alone.

## 6. Start it automatically

Make the copy that the hub runs from, then the definition of its service:

```sh
npm run deploy
npm run service
```

The second command prints others to install, restart and remove the service. Run the ones that install it. They ask for your password because they add a system service, but the hub itself runs as you.

Then test the hub:

1. Restart the Mac and don't log in. The page should load on your phone. (With FileVault on, enter the password first.)
2. Log in and stop the hub with `pkill -f src/server/main.ts`. The page should load again within a minute.

If it does not start, read the log:

```sh
tail -20 ~/Library/Logs/family-hub.log
```

A mistake in `config.json` shows up there. launchd keeps trying, so the hub starts once you fix it.

## 7. Set up the frame

In the kiosk app, set:

- **Start address** to `http://ADDRESS:8080`, using the Mac's address and not a name ending in `.local`, which can be unreliable on Android.
- **Orientation** to portrait, and full screen with the status and navigation bars hidden.
- **Media volume,** in Android's own settings, to the maximum. The page cannot change it, and at 0 the hub's only sound is silent.
- **Keep the screen on.** The page cannot do this itself without HTTPS.
- **Reload on error,** so the frame keeps trying if it starts before the Mac after a power cut. Once the page has loaded, it recovers by itself.
- **Start on boot.**
- **DOM storage** on, if there is a setting for it. Without it, new versions appear at the next nightly reload instead of within two minutes.

In Home HQ, these are set from a computer connected to the frame by USB, with Android's `adb` tool:

```sh
adb shell am start -n com.wesbos.homehq/.MainActivity --es url http://ADDRESS:8080/
adb shell am start -n com.wesbos.homehq/.MainActivity --ez home true
adb shell cmd package set-home-activity com.wesbos.homehq/.Home
```

The last two make it start on boot. If the third fails, repeat it after a few seconds. Then wait 30 seconds before you restart the frame, because Android saves the choice late. Don't rely on `adb reverse` to reach the hub: it needs the cable, and a restart clears it.

Names vary between apps. If the app can limit which addresses open, allow only the hub's.

## Updating

Put what is in this folder on the frame, whichever branch it is on:

```sh
npm run deploy
```

It needs no password. The command builds a copy in `live`, tries it with a copy of the data, and then restarts the hub with it. The frame loads it within two minutes, once nobody is using it. If the new version does not build or start, the hub goes on with the one it has, and the command says why.

The hub runs only from `live`. You can edit files here and switch branches, and nothing changes on the frame until you deploy. Changes that you have not committed are deployed too.

To install the latest version from GitHub:

```sh
git switch main
git pull
npm run deploy
```

**See what is running.** `http://ADDRESS:8080/api/health` shows the branch and commit under `deployed`.

**When a version needs a new setting,** add it to `config.json` before you deploy. Leave settings that are no longer needed until the new version has run for a while, because the previous one may still need them.

**Copies of the data.** Each deploy first copies the data to `data/backups`. It keeps the last five copies, and the last one from before each change to how data is stored. They are on the same disk, so keep making copies elsewhere too, as in section 5.

**After changing `config.json` or upgrading Node.js,** restart the hub:

```sh
sudo launchctl kickstart -k system/com.familyhub.hub
```

If it does not come back after upgrading Node.js, run `npm run service` again and repeat the install commands, in case Node has moved. If the Mac's firewall is on, repeat the two firewall commands in section 2 as well, because it treats each version as a new program.

**The first time you update to a version that manages calendars on the phone,** nothing needs to be set up first. The hub copies the calendars from `config.json`, with the people they are linked to, and from then on ignores those in the file. Check the list on the phone page. Once the version has run for a while, delete `"calendars"` from `config.json`. Keep it until then, because earlier versions read their calendars from there. They also can't read the data after this update, so going back needs the copy that the deploy made, as below.

**The first time you update to a version with people,** check `config.json` first: two calendars can't have the same name. Then add the family, as in section 4. Until you do, every event is without a color. Calendars no longer need a `"color"`, but keep those you have until you are sure that you won't go back, because earlier versions don't start without them.

**The first time you update to a version with tasks,** nothing needs to be set up first. Chores from the version before become tasks, with their turns. Home looks the same until you add a task, except that the number of events that don't fit is now beside "Today". Earlier versions can't read the data after this update, so going back needs the copy that the deploy made, as below.

## Going back to an earlier version

If the version you want has `npm run deploy`, check it out and deploy it. Find it with `git log --oneline`:

```sh
git checkout COMMIT
npm run deploy
```

`config.json` and what the family has entered are left alone. If the command says that the stored data is from a newer version, it also names the copy from before that. Put that copy in place as in section 5, but deploy before you start the hub again. What the family entered after the copy was made is lost. Versions from before calendars were managed on the phone need them in `config.json`:

```json
"calendars": [
  { "name": "Family", "url": "https://calendar.google.com/calendar/ical/…/basic.ics" }
]
```

Protect the file with `chmod 600 config.json` if it holds addresses.

A version from before `npm run deploy` needs the command from `main`:

```sh
git checkout COMMIT
git checkout main -- scripts
node scripts/deploy.ts
```

To return, use `git switch --force main`, which also discards other edits, and deploy again. Versions from before people need a `"color"` for each calendar in `config.json`: `coral`, `lime`, `green`, `teal`, `violet` or `pink`.
