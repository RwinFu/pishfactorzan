"""Run against the local server with Playwright for Python and Chromium."""
import os
import re
import shutil
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

URL = os.environ.get("TEST_URL", "http://127.0.0.1:3000/")
errors = []


def workflow(page, folder):
    page.set_default_timeout(4000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.goto(URL, wait_until="networkidle")
    loc = page.locator

    def click(action):
        loc(f'[data-action="{action}"]:visible').first.click()

    def field(name):
        return loc(f'main [data-key="{name}"]')

    def check_total(value):
        expect(loc("#total")).to_have_text(value)

    check_total("5,400")
    for width in [320, 390, 710, 768, 960, 1024, 1400]:
        page.set_viewport_size({"width":width, "height":850})
        assert page.evaluate("document.body.scrollWidth <= innerWidth"), width
    def edit(key, text):
        loc(f'[data-edit="{key}"]').first.click()
        loc("#inline").fill(text)
        page.keyboard.press("Escape")

    expect(loc(".sheet tbody tr")).to_have_count(2)
    expect(loc(".sheet th")).to_have_count(7)
    expect(loc(".sheet .summary-print")).to_have_count(0)
    expect(loc(".sheet .letter-foot")).to_contain_text("www.persiarobot.com")
    edit("0.maker","NSK")
    edit("0.lead","۳ ماه")
    edit("0.price","۱۲۵۰٫۲۵")
    check_total("5,400.50")
    expect(loc(".sheet tbody tr").first.locator('td').last).to_contain_text("2,500.50")
    edit("0.price","1250")
    edit("letter.payment","پیش‌پرداخت آزمایشی")
    edit("letter.signer","مسئول فروش")
    field("showTotal").check()
    expect(loc(".grand")).to_contain_text("5,400")
    field("showTotal").uncheck()
    field("layout").select_option("invoice")
    expect(loc(".contacts")).to_have_count(1)
    field("layout").select_option("offer")
    expect(loc('[data-edit="0.maker"]')).to_have_text("NSK")
    expect(loc('[data-edit="0.lead"]')).to_have_text("۳ ماه")
    expect(loc('[data-edit="seller.name"]')).to_have_text("پرشیا رباط ماشین")
    assert loc(".sheet").evaluate("el=>Math.abs(el.offsetWidth/el.offsetHeight-210/297)<.001")
    click("whole")
    assert loc(".sheet").bounding_box()["height"] < 850
    edit("buyer.name", "شرکت تست")
    edit("0.qty", "۴")
    check_total("7,900")
    edit("0.qty", "۲")
    click("whole")
    edit("notes", "شرایط فروش اختصاصی")
    click("save-brand")
    click("confirm")
    loc('[data-brand="bearing"]').click()
    expect(loc('[data-edit="seller.name"]')).to_have_text("برینگ آنلاین")
    expect(loc('[data-edit="buyer.name"]')).to_have_text("شرکت تست")
    expect(loc('[data-edit="notes"]')).to_contain_text("ارزش افزوده")
    page.wait_for_function('document.querySelector(".logo-print img").naturalWidth>0')
    loc('[data-brand="prm"]').click()
    expect(loc('[data-edit="notes"]')).to_have_text("شرایط فروش اختصاصی")
    check_total("5,400")
    page.pdf(path=str(folder / "sample.pdf"), prefer_css_page_size=True)
    click("preview")
    for width in [320,390,768,1024,1400]:
        page.set_viewport_size({"width":width,"height":850})
        for prop in ["maker", "lead"]:
            rect=field("0."+prop).bounding_box()
            assert 0<=rect["x"] and rect["x"]+rect["width"]<=width
    click("add")
    field("2.name").fill("تست")
    field("2.price").fill("۱٬۲۰۰")
    field("2.qty").fill("۲٫۵")
    expect(loc("#line2")).to_have_text("3,000")
    loc('.form-view [data-row="2"] [data-action=row]').click()
    click("up")
    expect(field("1.name")).to_have_value("تست")
    loc('.form-view [data-row="1"] [data-action=remove]').click()
    check_total("5,400")
    click("undo")
    expect(field("1.name")).to_have_value("تست")
    click("redo")
    field("currency").select_option("تومان")
    click("confirm")
    field("currency").select_option("ریال")
    click("convert")
    check_total("۵۴٬۰۰۰")
    field("currency").select_option("تومان")
    click("convert")
    click("new")
    expect(field("number")).to_have_value(re.compile("۱۰۰۲$"))
    click("preview")
    expect(loc('[data-edit="notes"]')).to_have_text("شرایط فروش اختصاصی")
    expect(loc('[data-edit="letter.payment"]')).to_have_text("پیش‌پرداخت آزمایشی")
    click("print")
    expect(loc("#toast")).to_contain_text("خریدار")
    click("preview")
    for name in ["seller", "buyer"]:
        click(name)
        loc("dialog [data-key=name]").fill(name + " نمونه")
        loc("dialog [data-key=phone]").fill("۰۲۱۰۰۰۰۰۰۰۰")
        loc("dialog form button.primary").click()
    field("0.name").fill('قطعه <نمونه> & "سفید"')
    field("0.price").fill("۱۰۰۰۰۰")
    field("0.off").fill("۱۰")
    field("tax").fill("۱۰")
    field("mode").select_option("fixed")
    field("discount").fill("۲۰۰۰")
    field("shipping").fill("۳۲۰۰")
    check_total("۱۰۰٬۰۰۰")
    field("tax").fill("۱۲۰")
    check_total("—")
    click("print")
    expect(loc("#toast")).to_contain_text("درصد")
    field("tax").fill("10")
    field("notes").fill("<b>text</b>")
    field("compact").check()
    loc('[aria-label="آبی"]').click()
    image = loc(".brand img").screenshot()
    click("logo")
    loc("#image").set_input_files({"name":"test.png","mimeType":"image/png","buffer":image})
    expect(loc("dialog")).not_to_be_visible()
    page.reload(wait_until="networkidle")
    check_total("۱۰۰٬۰۰۰")
    expect(loc("#paper article")).to_have_class(re.compile("sheet offer compact"))
    expect(loc('[data-edit="notes"]')).to_have_text("<b>text</b>")
    expect(loc("#paper article img")).to_have_count(1)
    page.evaluate("window.print = () => window.printed = true")
    click("print")
    assert page.evaluate("window.printed")
    click("backup")
    with page.expect_download() as download:
        click("export")
    backup = folder / "backup.json"
    download.value.save_as(backup)
    loc("#restore").set_input_files(str(backup))
    expect(loc("dialog")).not_to_be_visible()
    click("archive")
    expect(loc(".record")).to_have_count(4)
    loc("#search").fill("۱۰۰۲")
    expect(loc(".record")).to_have_count(2)
    click("copy")
    expect(field("number")).to_have_value(re.compile("۱۰۰۳$"))
    click("archive")
    click("delete")
    click("confirm")
    expect(loc(".record")).to_have_count(4)
    loc("#search").fill("1002")
    click("load")
    other = page.context.new_page()
    other.goto(URL,wait_until="networkidle")
    expect(loc("#status")).to_have_text("ذخیره شد")
    other.locator('[data-key="title"]').fill("تغییر در تب دیگر")
    expect(loc("#warning")).to_contain_text("تب دیگری")
    click("recover")
    expect(loc("#status")).to_have_text("ذخیره شد")
    other.close()
    page.set_viewport_size({"width":375,"height":812})
    click("add")
    page.keyboard.press("Escape")
    loc('#paper [data-row="1"] [data-action=row]').click()
    click("catalog")
    loc("#lookup").fill("سفید")
    click("choose")
    expect(loc('[data-edit="1.name"]')).to_have_text('قطعه <نمونه> & "سفید"')
    click("buyer")
    loc("#previous").select_option("0")
    expect(loc('dialog [data-key=name]')).to_have_value("buyer نمونه")
    click("close")
    edit("1.name","لوازم جانبی")
    edit("1.price","۶۰۰")
    expect(loc("#paper .sheet tbody tr")).to_have_count(2)
    expect(loc('[data-edit="1.price"]')).to_have_text('600')
    import json
    data = json.loads(backup.read_text())
    long_doc = data["docs"][0]
    long_doc["items"] = [dict(long_doc["items"][0], name=f"Item {i:03d}") for i in range(100)]
    data["docs"] = [long_doc]
    click("backup")
    loc("#restore").set_input_files({"name":"long.json","mimeType":"application/json","buffer":json.dumps(data).encode()})
    expect(loc("dialog")).not_to_be_visible()
    click("archive")
    click("load")
    expect(loc("#paper tbody tr")).to_have_count(100)
    count=loc(".sheet").count()
    assert count>1
    edit("99.name","Item 099")
    assert loc(".sheet").count()==count
    assert loc("#paper").get_attribute("data-overflow")=="false"
    page.pdf(path=str(folder / "long.pdf"), prefer_css_page_size=True)
    if shutil.which("pdfinfo") and shutil.which("pdftotext"):
        import subprocess
        info=subprocess.check_output(["pdfinfo", str(folder / "long.pdf")]).decode()
        assert int(re.search(r"Pages:\s+(\d+)",info)[1]) == count
        text=subprocess.check_output(["pdftotext","-layout",str(folder / "long.pdf"),"-"]).decode()
        assert text.count("Item")==100
    click("columns")
    loc("#column-label").fill("Part ID")
    loc(".column-form .primary").click()
    expect(loc(".edit-column")).to_have_count(loc(".sheet table").count())
    edit("99.extra.0","P-100")
    click("signature")
    loc("#mark-page").select_option("1")
    click("apply")
    expect(loc('.sheet').first.locator('[data-mark="signature"]')).to_have_count(1)
    page.reload(wait_until="networkidle")
    expect(loc('[data-edit="99.extra.0"]')).to_have_text("P-100")
    assert not errors, errors


def customization(page, folder):
    page.set_default_timeout(4000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(URL, wait_until="networkidle")
    loc = page.locator
    def click(action):
        loc(f'[data-action="{action}"]:visible').first.click()

    click("columns")
    loc("#column-label").fill('کد "قطعه"')
    loc(".column-form .primary").click()
    loc('[data-edit="0.extra.0"]').click()
    loc("#inline").fill("FR-22")
    page.keyboard.press("Escape")
    click("edit-column")
    loc("#column-label").fill("Part ID")
    loc("#column-slot").select_option("1")
    loc("#column-width").select_option("9")
    loc(".column-form .primary").click()
    expect(loc(".sheet th").nth(1)).to_have_text("Part ID")
    expect(loc(".sheet tbody td").nth(1)).to_have_text("FR-22")
    click("edit-column")
    click("delete")
    click("confirm")
    expect(loc(".sheet th")).to_have_count(7)
    click("undo")
    expect(loc('[data-edit="0.extra.0"]')).to_have_text("FR-22")
    click("preview")
    click("columns")
    loc("#column-label").fill("مبدأ")
    loc(".column-form .primary").click()
    loc('[data-key="0.extra.1"]').fill("آلمان")
    loc('.form-view [data-row="0"] [data-action=row]').click()
    click("copy")
    loc('[data-key="1.extra.0"]').fill("A-1")
    expect(loc('[data-key="0.extra.0"]')).to_have_value("FR-22")
    loc('.form-view [data-row="1"] [data-action=remove]').click()
    for width in [320,390,768,1024,1400]:
        page.set_viewport_size({"width":width,"height":920})
        assert page.evaluate("document.body.scrollWidth <= innerWidth"),width
    click("preview")
    loc('[data-key=layout]').select_option("invoice")
    expect(loc('[data-edit="0.extra.1"]')).to_have_text("آلمان")
    loc('[data-key=layout]').select_option("offer")
    expect(loc("#total")).to_have_text("5,400")
    stamp = loc('[data-mark="stamp"]')
    sign = loc('[data-mark="signature"]')
    def coords(mark):
        return mark.evaluate("""el=>{
          const rect=el.getBoundingClientRect(), page=el.parentNode.getBoundingClientRect()
          return [(rect.x+rect.width/2-page.x)/page.width,(rect.y+rect.height/2-page.y)/page.height]
        }""")
    def near(mark, pair):
        xy=coords(mark)
        assert max(abs(a-b) for a,b in zip(xy,pair))<.004, (xy,pair)
    def drag(mark, x, y):
        mark.scroll_into_view_if_needed()
        box = mark.bounding_box()
        sheet = loc(".sheet").first.bounding_box()
        page.mouse.move(box["x"]+box["width"]/2, box["y"]+box["height"]/2)
        page.mouse.down()
        page.mouse.move(sheet["x"]+x*sheet["width"],sheet["y"]+y*sheet["height"],steps=8)
        page.mouse.up()
        expect(loc("dialog")).not_to_be_visible()
        near(mark, (x,y))

    image = loc(".brand img").screenshot()
    for mark in [stamp,sign]:
        mark.click()
        loc("#image").set_input_files({"name":"test.png","mimeType":"image/png","buffer":image})
        expect(mark.locator("img")).to_have_count(1)
    click("whole")
    first = coords(stamp)
    second = coords(sign)
    drag(stamp,.73,.68)
    near(sign,second)
    click("undo")
    near(stamp,first)
    click("redo")
    near(stamp,(.73,.68))
    click("bigger")
    drag(sign,.35,.59)
    near(stamp,(.73,.68))
    sign.click()
    loc("#mark-width").fill("32")
    click("apply")
    page.reload(wait_until="networkidle")
    near(stamp,(.73,.68))
    near(sign,(.35,.59))
    expect(loc('[data-edit="0.extra.0"]')).to_have_text("FR-22")
    assert "32mm" in sign.get_attribute("style")
    page.pdf(path=str(folder / "marks.pdf"),prefer_css_page_size=True)
    try:
        import fitz
    except ImportError:
        pass
    else:
        with fitz.open(folder / "marks.pdf") as pdf:
            sheet = pdf[0]
            assert "FR-22" in sheet.get_text()
            positions = []
            for img in sheet.get_image_info():
                x, y, right, bottom = img["bbox"]
                positions.append(((x + right)/2/sheet.rect.width, (y + bottom)/2/sheet.rect.height))
            for a,b in [(.73,.68),(.35,.59)]:
                assert any(abs(x-a)<.003 and abs(y-b)<.003 for x,y in positions)
    click("save-brand")
    click("confirm")
    click("new")
    near(stamp,(.73,.68))
    expect(loc(".sheet th")).to_have_count(9)
    expect(loc('[data-edit="0.extra.0"]')).to_have_text("")
    assert not errors,errors



def touch_drag(browser):
    context = browser.new_context(viewport={"width": 390, "height": 845}, has_touch=True, is_mobile=True)
    page = context.new_page()
    page.goto(URL, wait_until="networkidle")
    page.evaluate("document.fonts.ready")
    sign = page.locator("[data-mark=signature]")
    sign.evaluate("el => el.scrollIntoView({block:'center'})")
    box = sign.bounding_box()
    x, y = box["x"] + box["width"]/2, box["y"] + box["height"]/2
    session = context.new_cdp_session(page)

    def send(event, step=0):
        points = [] if event == "touchEnd" else [{"x": x + 16*step, "y": y - 12*step}]
        session.send("Input.dispatchTouchEvent", {"type": event, "touchPoints": points})

    send("touchStart")
    for step in range(1, 11):
        send("touchMove", step)
    send("touchEnd")
    expect(page.locator("dialog")).not_to_be_visible()
    moved = sign.bounding_box()
    assert abs(moved["x"] - box["x"] - 160) < 1 and abs(moved["y"] - box["y"] + 120) < 1
    sign.tap()
    expect(page.locator("#image")).to_be_visible()
    context.close()



if __name__ == "__main__":
    with sync_playwright() as pw, tempfile.TemporaryDirectory() as temp:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        workflow(browser.new_context().new_page(), Path(os.environ.get("TEST_DIR",temp)))
        customization(browser.new_context().new_page(), Path(os.environ.get("TEST_DIR",temp)))
        touch_drag(browser)
        browser.close()
        print("Browser workflow passed")
