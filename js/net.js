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

  Net.start = function () {
    if (peer) return;
    if (typeof root.Peer === 'undefined') { Net.status = 'error'; Net.error = 'Phone pad is not available on this device.'; changed(); return; }
    Net.status = 'starting'; Net.error = ''; changed();
    var tries = 0;
    function open() {
      tries++;
      Net.code = genCode();
      var p;
      try { p = new root.Peer(ID_PREFIX + Net.code, { debug: 0 }); }
      catch (e) { Net.status = 'error'; Net.error = 'Phone pad is not available on this device.'; changed(); return; }
      peer = p;
      p.on('open', function () { Net.status = 'ready'; changed(); });
      p.on('error', function (err) {
        if (err && err.type === 'unavailable-id' && tries < 6) { try { p.destroy(); } catch (e) {} peer = null; open(); return; }
        if (err && (err.type === 'network' || err.type === 'server-error' || err.type === 'socket-error' || err.type === 'socket-closed')) {
          Net.status = 'error'; Net.error = 'Cannot reach the pairing service. You can still play with the remote or touch.'; changed();
        }
      });
      p.on('disconnected', function () { if (Net.status === 'ready') { Net.status = 'error'; Net.error = 'Pairing service dropped. Close and reopen Phone Pad.'; changed(); } });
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
