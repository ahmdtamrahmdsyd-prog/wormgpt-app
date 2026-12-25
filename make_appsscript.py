import json, subprocess, urllib.request, sys

PROJECT = "mido-ai-14d08"

APPS = r'''
function doPost(e) {
  try {
    var d = JSON.parse(e.postData.contents);
    if (!d || !d.token) return out('no token');
    var payload = {
      message: {
        token: d.token,
        notification: { title: d.title || 'WORMGPT', body: d.body || '' },
        data: { title: d.title || 'WORMGPT', body: d.body || '' },
        android: { priority: 'high', notification: { channel_id: 'wormgpt', sound: 'default' } }
      }
    };
    var res = UrlFetchApp.fetch('https://fcm.googleapis.com/v1/projects/PROJECT_ID/messages:send', {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });
    return out('fcm ' + res.getResponseCode() + ' ' + String(res.getContentText()).slice(0, 300));
  } catch (err) {
    return out('err ' + err);
  }
}

function doGet(e) {
  return out('wormgpt push ok');
}

function out(s) {
  return ContentService.createTextOutput(s);
}
'''.replace('PROJECT_ID', PROJECT)

MANIFEST = {
    "timeZone": "Africa/Cairo",
    "exceptionLogging": "STACKDRIVER",
    "runtimeVersion": "V8",
    "oauthScopes": [
        "https://www.googleapis.com/auth/script.external_request",
        "https://www.googleapis.com/auth/firebase.messaging",
    ],
    "webapp": {"executeAs": "USER_DEPLOYING", "access": "ANYONE_ANONYMOUS"},
}


def token():
    return subprocess.run(["gcloud", "auth", "print-access-token"], capture_output=True, text=True).stdout.strip()


def api(method, url, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method,
                                 headers={"Authorization": "Bearer " + token(),
                                          "Content-Type": "application/json"})
    try:
        return json.load(urllib.request.urlopen(req))
    except Exception as e:
        try:
            return {"error": e.read().decode()[:500]}
        except Exception:
            return {"error": str(e)}


def main():
    subprocess.run(["gcloud", "services", "enable", "script.googleapis.com",
                    "fcm.googleapis.com", "--project", PROJECT], capture_output=True, text=True)
    proj = api("POST", "https://script.googleapis.com/v1/projects", {"title": "WORMGPT push"})
    sid = proj.get("scriptId")
    if not sid:
        print("CREATE_FAIL", json.dumps(proj)[:400])
        return
    print("SCRIPT_ID", sid)
    files = [
        {"name": "appsscript", "type": "JSON", "source": json.dumps(MANIFEST)},
        {"name": "Code", "type": "SERVER_JS", "source": APPS},
    ]
    upd = api("PUT", "https://script.googleapis.com/v1/projects/%s/content" % sid, {"files": files})
    print("CONTENT", "ok" if upd.get("scriptId") else json.dumps(upd)[:400])
    ver = api("POST", "https://script.googleapis.com/v1/projects/%s/versions" % sid,
              {"description": "v1"})
    vnum = ver.get("versionNumber")
    print("VERSION", vnum if vnum else json.dumps(ver)[:300])
    if not vnum:
        return
    dep = api("POST", "https://script.googleapis.com/v1/projects/%s/deployments" % sid,
              {"versionNumber": vnum, "manifestFileName": "appsscript", "description": "web app"})
    did = dep.get("deploymentId")
    print("DEPLOYMENT_ID", did if did else json.dumps(dep)[:400])
    if did:
        print("WEBAPP_URL https://script.google.com/macros/s/%s/exec" % did)


main()
