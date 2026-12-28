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

Set your own location and time zone when the file opens, and save it before you go on. The next section explains calendars. To start without any, use `"calendars": []`.

On your phone, connected to the home Wi-Fi, open `http://ADDRESS:8080`, using the Mac's address. If the page does not load, the Mac's firewall may be blocking it. Check it and allow Node:

```sh
/usr/libexec/ApplicationFirewall/socketfilterfw --getglobalstate
sudo /usr/libexec/ApplicationFirewall/socketfilterfw --add "$(realpath "$(which node)")"
sudo /usr/libexec/ApplicationFirewall/socketfilterfw --unblockapp "$(realpath "$(which node)")"
```

Press Control-C to stop the hub when it works.

## 3. Add calendars

Each calendar in `config.json` has a name to show and an address:

```json
"calendars": [
  { "name": "Family", "url": "https://calendar.google.com/calendar/ical/…/basic.ics" },
  { "name": "Soccer", "url": "webcal://team.example/schedule.ics" }
]
```

Each calendar needs a name of its own. If the same invitation is on several calendars, it appears once, under the one listed first. Restart the hub after a change.

**Google calendars.** On a computer:

1. Open [Google Calendar](https://calendar.google.com), then Settings (the gear) > Settings.
2. Under "Settings for my calendars", choose the calendar, then "Integrate calendar".
3. Copy the "Secret address in iCal format".

Anyone with that address can read the whole calendar, so treat it like a password. Don't paste it into chats or commit it. If it gets out, choose Reset beside it and put the new address in `config.json`. Some work and school accounts don't offer a secret address, and those calendars can't be added.

**Sports and other calendars.** Look on the team's or league's site for "Subscribe", "Sync" or "iCal", and copy the link's address. It usually starts with `webcal://` or ends in `.ics`. A downloaded file won't work, because it never updates.

**Protect the file,** so that other accounts on the Mac can't read the addresses:

```sh
chmod 600 config.json
```

**What others can see.** Anyone on your home network can open the hub and read event titles, times and places. Descriptions, guests and calendar addresses are never sent. If visitors use your Wi-Fi, give them a guest network.

**Where they appear.** Today's events are on Home. Our Week shows seven days, starting today. Touch a day to see everything on it.

**See another week.** To check how a particular week looks, give its first day:

```sh
npm run preview -- 2026-08-30
```

Then open <http://localhost:5174>. It uses your real calendars, and the usual hub keeps running. Its meals and people start empty and are gone when it stops, so you can try things without changing your own. The forecast is today's, because past ones aren't available.

**How quickly changes appear.** The hub checks every 10 minutes, but each service decides when to update its feed. Google's can take longer than its own app.

## 4. Add the family

Events show whose they are by color, once the hub knows who is in the family.

**Open the phone page.** On the home Wi-Fi, open `http://ADDRESS:8080/manage` on a phone, using the Mac's address. The Mac's local name works too, and doesn't change if the address does. This shows it:

```sh
echo "http://$(scutil --get LocalHostName).local:8080/manage"
```

Add the page to your phone's home screen to find it again. Anyone on your home network can open it and make changes, without a password.

**Add people.** Touch People, and add everyone with a color. There are six colors and nobody shares one, so the list holds six people. The frame shows changes within a minute.

**Link calendars.** Touch Calendars, and choose whose each one is. All events of a linked calendar are that person's, whatever their titles say. Leave calendars that several people share linked to nobody.

**Name people in titles.** On a calendar that is linked to nobody, events belong to everyone whose name is in the title:

| Title | Whose it is |
| --- | --- |
| Reese FCW game | Reese's |
| Reese & Colby dentist | Both |
| REESE'S recital | Reese's |
| Noah's party | Not Noa's, because only whole names count |
| Movie night | Nobody's, so it shows its calendar's name |

The name has to be as it is in the list. Nicknames don't count. A name that is also a word, such as Will or May, can match by mistake. Linking the calendar to someone avoids it, because titles then don't count.

An event on several calendars belongs to the people of all those that are linked. Links go by the calendar's name, so after you change a name in `config.json`, link that calendar again.

**See one person's week.** Our Week lists everyone at the bottom. Touch a name to see only that person's events, and touch it again to see everyone's. The frame also goes back to everyone's when it returns to Home.

## 5. Plan dinners

**List your meals on a phone.** Open the phone page from section 4, which starts with Meals.

**Choose dinners on the frame.** On Our Week, touch a day and then Dinner. You can plan today and the next six days. When a meal is removed from the list, days that already have it keep it.

**Back it up.** The meals, dinners, people and links are kept in `data/hub.db` and nowhere else. This copies them, even while the hub runs:

```sh
sqlite3 data/hub.db ".backup $HOME/family-hub-$(date +%F).db"
```

Time Machine covers the file too, if it covers this folder. To go back to a copy, stop the hub, put the copy in place and start the hub again. These are the commands once it starts automatically, as set up in the next section:

```sh
sudo launchctl bootout system/com.familyhub.hub
rm -f data/hub.db data/hub.db-wal data/hub.db-shm
cp ~/family-hub-DATE.db data/hub.db
sudo launchctl bootstrap system /Library/LaunchDaemons/com.familyhub.hub.plist
```

If the hub cannot read the file, it stops, says so in its log and leaves the file alone.

## 6. Start and update it automatically

```sh
npm run service
```

This writes the definitions of two services and prints the commands to install, restart and remove them. One runs the hub, and the other keeps it up to date. Run the install commands for both. They ask for your password because they add system services, but the services themselves run as you.

Then test the hub:

1. Restart the Mac and don't log in. The page should load on your phone. (With FileVault on, enter the password first.)
2. Log in and stop the hub with `pkill -f src/server/main.ts`. The page should load again within a minute.

If it does not start, read the log:

```sh
tail -20 ~/Library/Logs/family-hub.log
```

A mistake in `config.json` shows up there. launchd keeps trying, so the hub starts once you fix it.

Test updates by reading their log. It stays empty while there is nothing to do:

```sh
tail -20 ~/Library/Logs/family-hub-update.log
```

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

With the second service installed, there is nothing to do. When a change is merged into `main` and has passed its checks on GitHub, the Mac installs it within 15 minutes, and the frame loads it within two minutes after that, once nobody is using it. The hub keeps running while the new version is prepared. If a version does not start, the previous one comes back by itself.

This folder is for running the hub. Work on the code in another one, because updates pause while files here are edited or something other than `main` is checked out.

**See what is running.** Compare the `commit` that `http://ADDRESS:8080/api/health` shows with the latest one on GitHub.

**When an update does not arrive,** look at its checks on GitHub first, under Actions. Then read `~/Library/Logs/family-hub-update.log`. Each reason is logged once, not every minute, so the last line still applies.

| The log says | What to do |
| --- | --- |
| Waiting for its checks | Wait. They take a few minutes. |
| Did not pass its checks | Merge a correction. |
| Updates are paused | The same line says why, and how to resume. |
| Could not be reached | Nothing. The Mac tries again when it has a connection. |
| Could not be prepared, or started | Read the reason below that line. |
| Has to be installed by hand | Follow the steps below. The folder has changes that are not on GitHub, or the history there was rewritten. |
| The installed definition is out of date | Run `npm run service` and repeat the install commands. |

**Try a failed version again.** A version that failed is left out until another is merged. If the cause was on this Mac, such as a setting in `config.json`, correct it and run this in the hub's folder:

```sh
node scripts/update.ts --retry
```

**When a version needs a new setting,** add it to `config.json` before you merge. Leave settings that are no longer needed until the new version has run for a while, because the previous one may still need them.

**Copies of the data.** Before each update, the data is copied to `data/backups`, which keeps the last five copies whose names start with `before`. They are on the same disk, so keep making copies elsewhere too, as in section 5. A file whose name starts with `replaced` holds what a failed version had made of the data. You can delete it.

**After upgrading Node.js,** restart the hub:

```sh
sudo launchctl kickstart -k system/com.familyhub.hub
```

If it does not come back, run `npm run service` again and repeat the install commands, in case Node has moved. If the Mac's firewall is on, repeat the two firewall commands in section 2 as well, because it treats each version as a new program.

**Updating by hand.** Without the second service, or when the log asks for it:

```sh
sqlite3 data/hub.db ".backup $HOME/family-hub-$(date +%F).db"
git pull
npm ci
npm run build
sudo launchctl kickstart -k system/com.familyhub.hub
```

Restart the hub straight after building.

**The first time you update to a version with people,** check `config.json` first: two calendars can't have the same name. Then add the family, as in section 4. Until you do, every event is without a color. Calendars no longer need a `"color"`, but keep those you have until you are sure that you won't go back, because earlier versions don't start without them.

## Going back to an earlier version

The simplest way is to revert the pull request on GitHub and merge that. It installs like any other change.

To go back on the Mac itself, find the commit you want with `git log --oneline`, then:

```sh
git checkout COMMIT
npm ci
npm run build
sudo launchctl kickstart -k system/com.familyhub.hub
```

Updates pause until you return to `main`. `config.json` and what the family has entered are left alone. If the log says that the stored data is from a newer version, go back to a copy from before the update, as in section 5. The ones in `data/backups` work too. Versions from before people need a `"color"` for each calendar in `config.json`: `coral`, `lime`, `green`, `teal`, `violet` or `pink`.

To return to the version you had, and let updates go on from there:

```sh
git switch main
npm ci
npm run build
sudo launchctl kickstart -k system/com.familyhub.hub
```
