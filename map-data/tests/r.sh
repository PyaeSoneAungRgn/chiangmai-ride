cd ~/game
A='[["suthep",-30,1,-7682,-1828],["tao",-7600,-1800,-5309,-8866]]'
B='[["canyon",-2700,-1600,-10544,10027],["liam",-10544,10027,283,3760]]'
C='[["maejo",2493,455,2300,-12106],["festival",2300,-12106,2640,-2217],["sriv",905,470,-1150,-91]]'
TRIPS=$A FAST=$1 timeout 170 node o.mjs os/x ./r1.mjs > /tmp/ra & TRIPS=$B FAST=$1 timeout 170 node o.mjs os/x ./r1.mjs > /tmp/rb & TRIPS=$C FAST=$1 timeout 170 node o.mjs os/x ./r1.mjs > /tmp/rc & wait; grep -hv "ERR_FAILED\|loaded\|done" /tmp/ra /tmp/rb /tmp/rc
