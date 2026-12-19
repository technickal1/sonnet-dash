/* Phone controller link. The TV page hosts a PeerJS peer named "sonnetdash-CODE".
   The phone (pad.html) connects to it with the same code. The public PeerJS broker is only used for
   the handshake; the key presses travel over a WebRTC data channel (direct on the same Wi-Fi). */
(function (root) {
  'use strict';
  var ID_PREFIX = 'sonnetdash-';
  var ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ';   // no I, L, O: easy to read from across a room
  var Net = { code: '', status: 'off', phones: 0, onKey: null, onChange: null, error: '' };
  var peer = null, conns = [];

  function genCode() {
    var s = '';
    for (var i = 0; i < 4; i++) s += ALPHABET.charAt(Math.floor(Math.random() * ALPHABET.length));
    return s;
  }
  function changed() { if (Net.onChange) Net.onChange(); }

  function fail(msg) { Net.status = 'error'; Net.error = msg; changed(); }

  var SAVED = 'sonnetdash.padcode';        // the room code survives a TV page reload, so phones can reconnect
  function savedCode() { try { var c = localStorage.getItem(SAVED); return /^[A-Z]{4}$/.test(c || '') ? c : ''; } catch (e) { return ''; } }
  function saveCode(c) { try { localStorage.setItem(SAVED, c); } catch (e) {} }

  Net.start = function () {
    if (peer && (Net.status !== 'error' || Net.phones > 0)) return;   // already running (phones stay connected while you play)
    if (peer) { try { peer.destroy(); } catch (e) {} peer = null; conns = []; Net.phones = 0; }   // retry after an error
    if (typeof root.Peer === 'undefined') { fail('Phone pad is not available on this device.'); return; }
    Net.status = 'starting'; Net.error = ''; changed();
    var tries = 0, useCode = savedCode(), sameLeft = 3;
    function open() {
      tries++;
      Net.code = useCode || genCode();
      var p;
      try { p = new root.Peer(ID_PREFIX + Net.code, { debug: 0 }); }
      catch (e) { fail('Phone pad is not available on this device.'); return; }
      peer = p;
      var gaveUp = setTimeout(function () { if (peer === p && Net.status === 'starting') fail('Cannot reach the pairing service. You can still play with the remote or touch.'); }, 15000);
      p.on('open', function () { clearTimeout(gaveUp); saveCode(Net.code); Net.status = 'ready'; Net.error = ''; changed(); });
      p.on('error', function (err) {
        var type = err && err.type;
        if (type === 'unavailable-id' && tries < 6) {
          clearTimeout(gaveUp); try { p.destroy(); } catch (e) {} peer = null;
          if (useCode && sameLeft-- > 0) { setTimeout(open, 2500); return; }     // the broker may still hold our old id for a moment
          useCode = ''; open(); return;
        }
        if (type === 'peer-unavailable') return;       // only meaningful on the phone side
        clearTimeout(gaveUp);
        if (type === 'unavailable-id') fail('Could not make a room code. Try again.');
        else if (type === 'browser-incompatible' || type === 'webrtc') fail('Phone pad is not available on this device.');
        else fail('Cannot reach the pairing service. You can still play with the remote or touch.');
      });
      p.on('disconnected', function () {
        // the broker link dropped; existing phones keep working, so quietly try to get it back
        if (peer !== p || p.destroyed) return;
        setTimeout(function () { if (peer === p && p.disconnected && !p.destroyed) { try { p.reconnect(); } catch (e) {} } }, 1500);
        if (Net.phones === 0 && Net.status === 'ready') { Net.status = 'starting'; changed(); }
      });
      p.on('connection', function (conn) {
        var held = {};
        conn.on('open', function () {
          conns.push(conn); Net.phones = conns.length; changed();
          try { conn.send({ hello: 1 }); } catch (e) {}
        });
        conn.on('data', function (d) {
          if (!d || typeof d.k !== 'string') return;
          if (d.s) held[d.k] = true; else delete held[d.k];
          if (Net.onKey) Net.onKey(d.k, !!d.s);
        });
        function gone() {
          var i = conns.indexOf(conn); if (i >= 0) conns.splice(i, 1);
          Net.phones = conns.length;
          for (var k in held) if (Net.onKey) Net.onKey(k, false);   // release keys the phone was holding
          held = {}; changed();
        }
        conn.on('close', gone); conn.on('error', gone);
      });
    }
    open();
  };

  Net.stop = function () {
    if (peer) { try { peer.destroy(); } catch (e) {} }
    peer = null; conns = []; Net.phones = 0; Net.status = 'off'; Net.code = ''; changed();
  };

  Net.send = function (obj) {
    for (var i = 0; i < conns.length; i++) { try { conns[i].send(obj); } catch (e) {} }
  };

  root.Net = Net;
})(window);
