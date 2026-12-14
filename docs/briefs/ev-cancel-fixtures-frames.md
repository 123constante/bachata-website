# ev-cancel frames: taps in the mockup, and the words on screen (top to bottom)

Inventory first: before building, write INVENTORY.md (every field, state and option each frame shows, against the current Website app, file:line cited, GAPs listed; admin app and public page are not touched), and end with a coverage count, as `ev-cancel-fixtures.md` says.

## ev-c-ask-sold
Mockup taps: [data-open="0"] > [data-x="cancel"]
‹ My events | Live | ‹ | Fri 11 Dec | Bachata Fridays | › | 8pm | Beginners class | to 9pm · Beginner | Ana | A | Marco | M | Invited | 9pm | Improvers class | to 10pm · Improver | Sofia | S | Not claimed | James | J | Expired | 10pm | Social | to 2am | DJ Leo | DL | 2am | + Add a class or party | Venue | Tickets | Flyer | Video | Description | A | B | C | +2 | 5 going | › | Sold | 12 | Guests | 4 | In the raffle | 12 | Cancel Fri 11 Dec | See it as dancers see it | Share Fri 11 Dec | Cancel Fri 11 Dec? | Close | Dancers will see this date is cancelled. | 12 tickets sold. | See buyers | Yes, cancel it

## ev-c-ask-nosales
Mockup taps: #pick [data-c="15"] > [data-open="0"] > [data-x="cancel"]
‹ My events | Live | ‹ | Fri 11 Dec | Bachata Fridays | › | 8pm | Beginners class | to 9pm · Beginner | Ana | A | Marco | M | Invited | 9pm | Improvers class | to 10pm · Improver | Sofia | S | Not claimed | James | J | Expired | 10pm | Social | to 2am | DJ Leo | DL | 2am | + Add a class or party | Venue | Tickets | Flyer | Video | Description | A | B | C | +2 | 5 going | › | Sold | 0 | Guests | 4 | In the raffle | 12 | Cancel Fri 11 Dec | See it as dancers see it | Share Fri 11 Dec | Cancel Fri 11 Dec? | Close | Dancers will see this date is cancelled. | Yes, cancel it

## ev-c-cancelled-owner
Mockup taps: [data-open="0"] > [data-x="cancel"] > [data-x="yes"]
‹ My events | Cancelled | ‹ | Fri 11 Dec | Bachata Fridays | › | This date is cancelled. | Put Fri 11 Dec back on | 9 orders to refund, £120 | Refund all £120 | Maria S. | 1 ticket, £10 | Refund | James K. | 2 tickets, £20 | Refund | Priya D. | 1 ticket, £10 | Refund | All 9 orders show here.

## ev-c-refund-all-ask
Mockup taps: [data-open="0"] > [data-x="cancel"] > [data-x="yes"] > [data-ra="ask"]
‹ My events | Cancelled | ‹ | Fri 11 Dec | Bachata Fridays | › | This date is cancelled. | Put Fri 11 Dec back on | 9 orders to refund, £120 | Refund all £120 | Maria S. | 1 ticket, £10 | Refund | James K. | 2 tickets, £20 | Refund | Priya D. | 1 ticket, £10 | Refund | All 9 orders show here. | Refund 9 orders, £120? | Close | Refund | Keep

## ev-c-refund-all-done
Mockup taps: [data-open="0"] > [data-x="cancel"] > [data-x="yes"] > [data-ra="ask"] > [data-ra="all"]
‹ My events | Cancelled | ‹ | Fri 11 Dec | Bachata Fridays | › | This date is cancelled. | Put Fri 11 Dec back on | 9 orders refunded. | Maria S. | 1 ticket, £10 | Refunded | James K. | 2 tickets, £20 | Refunded | Priya D. | 1 ticket, £10 | Refunded | All 9 orders show here.

## ev-c-refund-one-ask
Mockup taps: [data-open="0"] > [data-x="cancel"] > [data-x="yes"] > [data-ra="one"]
‹ My events | Cancelled | ‹ | Fri 11 Dec | Bachata Fridays | › | This date is cancelled. | Put Fri 11 Dec back on | 9 orders to refund, £120 | Refund all £120 | Maria S. | 1 ticket, £10 | Refund | James K. | 2 tickets, £20 | Refund | Priya D. | 1 ticket, £10 | Refund | All 9 orders show here. | Refund Maria S., £10? | Close | Refund | Keep

## ev-c-refund-one-done
Mockup taps: [data-open="0"] > [data-x="cancel"] > [data-x="yes"] > [data-ra="one"] > [data-ra="goone"]
‹ My events | Cancelled | ‹ | Fri 11 Dec | Bachata Fridays | › | This date is cancelled. | Put Fri 11 Dec back on | Maria S. refunded. | 8 orders to refund, £110 | Refund all £110 | Maria S. | 1 ticket, £10 | Refunded | James K. | 2 tickets, £20 | Refund | Priya D. | 1 ticket, £10 | Refund | All 9 orders show here.

## ev-c-cancelled-nosales
Mockup taps: #pick [data-c="15"] > [data-open="0"] > [data-x="cancel"] > [data-x="yes"]
‹ My events | Cancelled | ‹ | Fri 11 Dec | Bachata Fridays | › | This date is cancelled. | Put Fri 11 Dec back on | See it as dancers see it | Share Fri 11 Dec

## ev-c-cancelled-team
Mockup taps: #pick [data-c="16"] > [data-x="cancel"] > [data-x="yes"]
‹ My events | Cancelled | ‹ | Fri 11 Dec | Bachata Fridays | › | This date is cancelled. | Put Fri 11 Dec back on | See it as dancers see it | Share Fri 11 Dec

## ev-c-cancelled-list
Mockup taps: [data-open="0"] > [data-x="cancel"] > [data-x="yes"] > [data-x="home"]
My events | Fridays | Sundays | Bachata Fridays | Live | Share | Edit every Friday | Or one event | Fri Nov | 20 | Fri Nov | 27 | Fri Dec | 4 | Fri Cancelled | 11 | Fri Dec | 18 | Fri Dec | 25 | Fri Jan | 1 | Fri Jan | 8 | Fri Jan | 15 | Fri Jan | 22 | Fri Jan | 29 | Fri Feb | 5 | Next party | Sat Dec | 19 | Christmas Social | Past parties | › | Home | Events | Tickets | You

## ev-c-back-on
Mockup taps: [data-open="0"] > [data-x="cancel"] > [data-x="yes"] > [data-x="restore"]
‹ My events | Live | ‹ | Fri 11 Dec | Bachata Fridays | › | Back on. | 8pm | Beginners class | to 9pm · Beginner | Ana | A | Marco | M | Invited | 9pm | Improvers class | to 10pm · Improver | Sofia | S | Not claimed | James | J | Expired | 10pm | Social | to 2am | DJ Leo | DL | 2am | + Add a class or party | Venue | Tickets | Flyer | Video | Description | A | B | C | +2 | 5 going | › | Sold | 12 | Guests | 4 | In the raffle | 12 | Cancel Fri 11 Dec | See it as dancers see it | Share Fri 11 Dec

## ev-c-one-why
Mockup taps: #pick [data-c="3"] > [data-open="0"] > [data-x="cancel"]
‹ My events | Live | Sat 19 Dec | Winter social | 9pm | Winter social | to 3am | DJ Mia | DM | DJ Sam | DS | 3am | + Add a class or party | Venue | Tickets | Flyer | Video | Description | A | B | C | +2 | 5 going | › | Sold | 12 | Guests | 4 | In the raffle | 12 | Name | Winter social | › | Date | Saturday 19 December | › | Music | Bachata, Sensual | › | Organisers | Latin Nights London | › | Cancel Sat 19 Dec | Pause or end it | See it as dancers see it | Share Sat 19 Dec | Why is it off? | Close | Dancers see your reason. | Venue closed | › | Venue not available | › | Teacher unavailable | › | Bank holiday | › | Low signups | › | No reason | › | Other | ›

## ev-c-one-confirm
Mockup taps: #pick [data-c="3"] > [data-open="0"] > [data-x="cancel"] > [data-why="Venue closed"]
‹ My events | Live | Sat 19 Dec | Winter social | 9pm | Winter social | to 3am | DJ Mia | DM | DJ Sam | DS | 3am | + Add a class or party | Venue | Tickets | Flyer | Video | Description | A | B | C | +2 | 5 going | › | Sold | 12 | Guests | 4 | In the raffle | 12 | Name | Winter social | › | Date | Saturday 19 December | › | Music | Bachata, Sensual | › | Organisers | Latin Nights London | › | Cancel Sat 19 Dec | Pause or end it | See it as dancers see it | Share Sat 19 Dec | Cancel the event on Saturday 19 December? | Close | Dancers will see: | Venue closed | Cancelled | 12 tickets sold. | See buyers | Yes, cancel the event | Back

## ev-c-one-confirm-noreason
Mockup taps: #pick [data-c="3"] > [data-open="0"] > [data-x="cancel"] > [data-why="No reason"]
‹ My events | Live | Sat 19 Dec | Winter social | 9pm | Winter social | to 3am | DJ Mia | DM | DJ Sam | DS | 3am | + Add a class or party | Venue | Tickets | Flyer | Video | Description | A | B | C | +2 | 5 going | › | Sold | 12 | Guests | 4 | In the raffle | 12 | Name | Winter social | › | Date | Saturday 19 December | › | Music | Bachata, Sensual | › | Organisers | Latin Nights London | › | Cancel Sat 19 Dec | Pause or end it | See it as dancers see it | Share Sat 19 Dec | Cancel the event on Saturday 19 December? | Close | Dancers will see: | Cancelled | 12 tickets sold. | See buyers | Yes, cancel the event | Back

## ev-c-one-cancelled
Mockup taps: #pick [data-c="3"] > [data-open="0"] > [data-x="cancel"] > [data-why="Venue closed"] > [data-x="yes"]
‹ My events | Cancelled | Sat 19 Dec | Winter social | This date is cancelled. | Dancers see: Venue closed | Put Sat 19 Dec back on | 9 orders to refund, £120 | Refund all £120 | Maria S. | 1 ticket, £10 | Refund | James K. | 2 tickets, £20 | Refund | Priya D. | 1 ticket, £10 | Refund | All 9 orders show here.

## ev-c-one-list
Mockup taps: #pick [data-c="3"] > [data-open="0"] > [data-x="cancel"] > [data-why="Venue closed"] > [data-x="yes"] > [data-x="home"]
My events | Winter social | Live | Share | Sat 19 Dec | Cancelled | › | Past parties | › | Home | Events | Tickets | You

## ev-c-all-ask
Mockup taps: [data-open="every"] > [data-x="end"] > [data-x="cancelall"]
‹ My events | Live | Every Friday | Bachata Fridays | 8pm | Beginners class | to 9pm · Beginner | Ana | A | Marco | M | Invited | 9pm | Improvers class | to 10pm · Improver | Sofia | S | Not claimed | James | J | Expired | 10pm | Social | to 2am | DJ Leo | DL | 2am | + Add a class or party | Venue | Tickets | Flyer | Video | Description | Name | Bachata Fridays | › | Music | Bachata, Sensual | › | Repeats | Weekly on Friday | › | Organisers | Latin Nights London | › | Not running Bachata Fridays any more? End it here. | See it as dancers see it | Share the event | Cancel every coming Friday? | Close | Dancers will see each coming date is cancelled. | 12 tickets sold. | See buyers | Yes, cancel them all | Back

## ev-c-all-ask-nosales
Mockup taps: #pick [data-c="15"] > [data-open="every"] > [data-x="end"] > [data-x="cancelall"]
‹ My events | Live | Every Friday | Bachata Fridays | 8pm | Beginners class | to 9pm · Beginner | Ana | A | Marco | M | Invited | 9pm | Improvers class | to 10pm · Improver | Sofia | S | Not claimed | James | J | Expired | 10pm | Social | to 2am | DJ Leo | DL | 2am | + Add a class or party | Venue | Tickets | Flyer | Video | Description | Name | Bachata Fridays | › | Music | Bachata, Sensual | › | Repeats | Weekly on Friday | › | Organisers | Latin Nights London | › | Not running Bachata Fridays any more? End it here. | See it as dancers see it | Share the event | Cancel every coming Friday? | Close | Dancers will see each coming date is cancelled. | Yes, cancel them all | Back

## ev-c-all-done
Mockup taps: [data-open="every"] > [data-x="end"] > [data-x="cancelall"] > [data-x="cancelallyes"]
My events | Fridays | Sundays | Bachata Fridays | Live | Share | Edit every Friday | Or one event | Fri Nov | 20 | Fri Nov | 27 | Fri Dec | 4 | Fri Cancelled | 11 | Fri Cancelled | 18 | Fri Cancelled | 25 | Fri Cancelled | 1 | Fri Cancelled | 8 | Fri Cancelled | 15 | Fri Cancelled | 22 | Fri Cancelled | 29 | Fri Cancelled | 5 | Next party | Sat Dec | 19 | Christmas Social | Past parties | › | Home | Events | Tickets | You
