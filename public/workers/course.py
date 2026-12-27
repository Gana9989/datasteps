"""Adapters for data displays and real Matplotlib artists. Called inside Pyodide."""
import ast, contextlib, io, json, traceback
import numpy as np

def grid(value):
    kind = type(value).__name__
    columns, rows = [], []
    if kind in ("DataFrame", "Series"):
        table = value.to_frame() if kind == "Series" else value
        if len(table) > 12 or len(table.columns) > 12:
            raise ValueError("Show up to twelve rows and columns with head or a slice.")
        columns = [str(c) for c in table.columns]
        if kind == "Series" and value.name is None:
            columns = ["Count"]
        rows = [str(r) for r in table.index]
        array = table.to_numpy()
    elif isinstance(value, dict):
        columns = list(map(str, value))
        array = np.asarray(list(value.values()), dtype=object)
        if array.ndim == 2:
            array = array.T
            rows = list(map(str, range(len(array))))
    else:
        array = np.asarray(value, dtype=object)
    dims = array.shape
    if array.ndim > 2 or array.size > 100 or any(x > 12 for x in dims):
        raise ValueError("Choose a smaller slice for the canvas, up to twelve rows and columns.")
    if kind == "ndarray":
        shape = str(dims)
    elif kind == "Series":
        shape = str(len(array))
    elif len(dims) == 2:
        shape = f"{dims[0]} × {dims[1]}"
    else:
        shape = str(dims[0]) if dims else ""
    def cell(x):
        if isinstance(x, np.generic):
            x = x.item()
        if x is None or isinstance(x, float) and not np.isfinite(x):
            return None
        if isinstance(x, (int, float)):
            return x
        return str(x)[:40]
    return dict(kind=kind, shape=shape, columns=columns, rows=rows,
                values=[[cell(x) for x in row] for row in np.atleast_2d(array).tolist()])

def ticks(ax):
    return [tick.get_text() for tick in ax.get_xticklabels()]

def bar_values(ax, expected):
    return len(ax.patches) == len(expected) and np.allclose([p.get_height() for p in ax.patches],expected)

def scatter_values(ax,x,y):
    expected = np.column_stack((x,y))
    return any(item.get_offsets().shape == expected.shape and
               np.allclose(item.get_offsets(),expected) for item in ax.collections)

def color_groups(ax):
    colors = ax.collections[0].get_facecolors()
    return len(colors)==3 and np.allclose(colors[0],colors[2]) and not np.allclose(colors[0],colors[1])

def boxes(ax,medians):
    return len(ax.patches)==len(medians) and all(
        any(len(l.get_ydata())==2 and np.allclose(l.get_ydata(),y) and
            np.isclose(np.mean(l.get_xdata()),i) for l in ax.lines) for i,y in enumerate(medians))

def violin_extent(ax,lo,hi):
    bodies=[c for c in ax.collections if 'PolyCollection' in type(c).__name__]
    if len(bodies)!=1: return False
    values=bodies[0].get_paths()[0].vertices[:,1]
    return np.allclose([values.min(),values.max()],[lo,hi])

def annotated(ax,base):
    cells = ax.collections[0].get_array()
    return np.array_equal(np.array(cells).reshape(base.shape),base) and len(ax.texts)==base.size and all(
        float(t.get_text())==base.flat[i] and np.allclose(t.get_position(),[i%3+0.5,i//3+0.5])
        for i,t in enumerate(ax.texts))

def draw(fig, animation):
    import xml.etree.ElementTree as ET
    if not fig.axes:
        raise ValueError("Draw a plot or create a pair of axes first.")
    if len(fig.axes)>16:
        raise ValueError("Keep the chart to at most 16 panels.")
    if animation=="panels":
        fig.set_size_inches(6.1,4.05)
        fig.subplots_adjust(left=.13,right=.98, bottom=.16, top=.97, wspace=.12,hspace=.12)
        for ax in fig.axes:
            ax.tick_params(labelsize=8)
    else:
        fig.set_size_inches(6.15,3.5)
        fig.tight_layout(pad=1.15)
    out = io.StringIO()
    fig.savefig(out, format="svg", metadata={"Date":None})
    root = ET.fromstring(out.getvalue())
    svg="{http://www.w3.org/2000/svg}"
    ET.register_namespace("",svg[1:-1])
    ET.register_namespace("xlink","http://www.w3.org/1999/xlink")
    meta=root.find(svg+"metadata")
    if meta is not None: root.remove(meta)
    groups=[g for g in root.iter(svg+"g") if g.get("id","").startswith("axes_")]
    frames=[]
    # PairGrid draws each diagonal histogram on a twin axis. Reveal the two together.
    panels={}
    if animation=="panels":
        for ax in fig.axes:
            key=tuple(round(x,4) for x in ax.get_position().bounds)
            if key not in panels: panels[key]=len(panels)+1
    def tag(node,n):
        node.set("data-phase",str(n))
        frames.append(n)
    count=0
    for a,group in enumerate(groups):
        if animation=="panels" or (animation=="axes" and len(groups)>1):
            key=tuple(round(x,4) for x in fig.axes[a].get_position().bounds)
            tag(group,panels.get(key,a+1))
            continue
        children=list(group)
        for el in children:
            tagname=el.get("id","")
            prefix=tagname.rsplit("_",1)[0]
            if prefix=="matplotlib.axis":
                if animation=="axes": count+=1;tag(el,count)
                if animation=="labels":
                    for txt in el:
                        if txt.get("id","").startswith("text_"):
                            count+=1;tag(txt,count)
            elif prefix=="patch" and el is not children[0]:
                if len(el) and "fill: none" not in el[0].get("style","") and animation in ("axes","bars","bins","labels","box"):
                    count+=1
                    tag(el,count)
            elif prefix=="PathCollection" or prefix=="QuadMesh":
                if prefix=="QuadMesh" and a>0: continue
                elements=[p for p in el.iter() if p.tag==svg+"use" or (p.tag==svg+"path" and p.get("clip-path"))] if prefix=="PathCollection" else list(el.iter(svg+"path"))
                for pt in elements:
                    count+=1
                    tag(pt,count)
            elif prefix=="line2d":
                if animation in ("box","violin") and count:
                    tag(el,count)
                elif animation=="points":
                    count+=1
                    tag(el,count)
                else:
                    paths=list(el.findall(svg+'path'))
                    points=list(el.iter(svg+"use"))
                    if paths and animation=="line":
                        for path in paths:
                            path.set("pathLength","100")
                            path.set("data-line",str(count+1))
                            tag(path,count+1)
                    for j,pt in enumerate(points): tag(pt,count+j+1)
                    if not points and not paths: tag(el,count+1)
                    count+=max(3,len(points))
                    frames.append(count)
            elif prefix in ("PolyCollection","FillBetweenPolyCollection"):
                count+=1;tag(el,count)
            elif prefix in ("legend","text"):
                if animation=="heatmap" and a==0:
                    labels=[g for g in children if g.get("id","").startswith("text_")]
                    tag(el,labels.index(el)+1)
                else:
                    count+=1;tag(el,count)
        if animation=="box" and count==1:
            # Box, whiskers, then the median line.
            lines=[el for el in children if el.get("id","").startswith("line2d_")]
            for i,el in enumerate(lines): tag(el,2 if i<4 else 3)
            count=3
        if animation=="violin" and count==1:
            for el in children:
                if el.get("id","").startswith("line2d_"):
                    count+=1;tag(el,count)
    return ET.tostring(root,encoding="unicode"),max(1,min(30,max(frames,default=1)))

def chart_details(fig, lesson):
    """Describe the artists, including the parts a beginner can change."""
    ax=fig.axes[0]
    def number(x):
        return str(round(float(x),3)).removesuffix(".0")
    def numbers(values):
        return ", ".join(map(number,values))
    def text(values):
        return ", ".join(map(str,values))
    def spans(ax):
        pos=ax.get_position()
        return round(pos.x0,2),round(pos.y0,2)
    try:
        info={}
        if lesson=="figure-and-axes":
            xy=[spans(a) for a in fig.axes]
            rows,cols=len({y for x,y in xy}),len({x for x,y in xy})
            info["Layout"]=f"{rows} row{'s' if rows!=1 else ''} × {cols} column{'s' if cols!=1 else ''}"
            info["Left title"]=ax.get_title()
        if lesson=="line" and ax.lines:
            curve=ax.lines[0]
            info["Subjects"]=text(curve.get_xdata())
            info["Mia’s scores"]=numbers(curve.get_ydata())
            info["Marker"]=str(curve.get_marker())
            info["Connecting line"]="Off" if curve.get_linestyle()=="None" else "On"
        if lesson in ("bar","labels"):
            info["Students"]=text(ticks(ax))
            info["Bar heights"]=numbers(p.get_height() for p in ax.patches)
            if lesson=="labels":
                info.update({"Chart title":ax.get_title(),"Horizontal label":ax.get_xlabel(),"Vertical label":ax.get_ylabel()})
        if lesson in ("scatter","hue") and ax.collections:
            points=ax.collections[0].get_offsets()
            info["Horizontal values"]=numbers(points[:,0])
            info["Vertical values"]=numbers(points[:,1])
            if lesson=="hue":
                info["Team colors"]="Grouped by team" if color_groups(ax) else "Teams not distinguished"
                info["Axes"]=ax.get_xlabel()+" / "+ax.get_ylabel()
        if lesson=="histogram" and ax.patches:
            info["Bin boundaries"]=numbers([p.get_x() for p in ax.patches]+[ax.patches[-1].get_x()+ax.patches[-1].get_width()])
            info["Marks per bin"]=numbers(p.get_height() for p in ax.patches)
        if lesson=="boxplot":
            info["Subjects"]=text(ticks(ax))
            info["Boxes"]=str(len(ax.patches))
        if lesson=="violin-plot":
            info["Subject"]=ax.get_ylabel()
            bodies=[c for c in ax.collections if 'PolyCollection' in type(c).__name__]
            info["Violins"]=str(len(bodies))
            if bodies:
                y=bodies[0].get_paths()[0].vertices[:,1]
                info["Vertical range"]=number(y.min())+" to "+number(y.max())
        if lesson=="heatmap" and ax.collections:
            info["Cells with labels"]=str(len(ax.texts))+" of 9"
            info["Color scale"]=" to ".join(map(number,ax.collections[0].get_clim()))
            info["Numbers"]=text(t.get_text() for t in ax.texts)
        if lesson=="pairplot":
            info["Panels"]=str(len(set(spans(a) for a in fig.axes)))
            ordered=sorted(fig.axes,key=lambda a:a.get_position().x0)
            info["Subjects"]=text(dict.fromkeys(a.get_xlabel() for a in ordered if a.get_xlabel()))
            info["Histograms"]=str(sum(bool(a.patches) for a in fig.axes))
        return {key:value[:110] for key,value in info.items()}
    except Exception:
        return {}

def run_course(code,spec_json):
    spec=json.loads(spec_json)
    output=io.StringIO()
    scope={"__name__":"__main__"}
    plot=spec["visual"]=="chart"
    plt=None
    log=lambda:output.getvalue().strip()[:6000]
    try:
        if plot:
            import matplotlib as mpl
            mpl.use('agg')
            import matplotlib.pyplot as plt
            plt.close("all")
            mpl.rcdefaults()
            mpl.rcParams.update({
              "svg.fonttype":"none","svg.hashsalt":"datasteps","font.size":11,
              "axes.spines.top":False,"axes.spines.right":False,
              "axes.prop_cycle":mpl.cycler(color=["#7553df","#12a584","#ed9741","#4287e6"]),
              "axes.grid":True,"axes.axisbelow":True,"axes.edgecolor":"#adb4cb",
              "axes.labelcolor":"#38405c","text.color":"#252746","axes.titleweight":"bold",
              "xtick.color":"#59617b","ytick.color":"#59617b","grid.color":"#eceef6",
              "lines.linewidth":2.4,"lines.markersize":8,"legend.frameon":False,
            })
        tree=ast.parse(code,"<editor>","exec")
        with contextlib.redirect_stdout(output),contextlib.redirect_stderr(output):
            exec(compile(tree,"<editor>","exec"),scope)
        key=spec["source"]
        other=spec.get("extra")
        ops=[n for n in ast.walk(tree) if isinstance(n,ast.Call) and isinstance(n.func,ast.Attribute)]
        main=next((n for n in ops if n.func.attr in ("plot","bar","barh","scatter","hist")),None)
        if plot and spec["module"]=="matplotlib" and main and len(main.args)>1:
            a,b=main.args[:2]
            if isinstance(b,ast.Name) and b.id in scope:
                if main.func.attr=="scatter" and isinstance(a,ast.Name):
                    key,other=a.id,b.id
                elif main.func.attr!="scatter":
                    key=b.id
        if key not in scope: raise ValueError("Keep the input variable "+key+" so the canvas can show it.")
        scene={"input":grid(scope[key])}
        scene["source"]=key
        if other and other in scope:
            scene["extra"]=grid(scope[other])
            scene["extraName"]=other
        nodes=list(ast.walk(tree))
        calls={getattr(n.func,"attr",getattr(n.func,"id","")) for n in nodes if isinstance(n,ast.Call)}
        last=next((n for n in reversed(tree.body) if not (isinstance(n,ast.Expr) and isinstance(n.value,ast.Call) and getattr(n.value.func,"id","")=="print")),None)
        if not plot:
            if "result" not in scope: raise ValueError("Store the answer in result to see it on the canvas.")
            scene["result"]=grid(scope["result"])
        else:
            fig=plt.gcf()
            scene["plot"],scene["parts"]=draw(fig,spec["animation"])
            if spec.get("test"): scene["details"]=chart_details(fig,spec["id"])
        if spec["id"]=="variables" and isinstance(last,ast.Assign) and isinstance(last.value,ast.Name):
            last=next((n for n in reversed(tree.body) if isinstance(n,ast.Assign) and isinstance(n.targets[0],ast.Name) and n.targets[0].id==last.value.id),last)
            scene["assignment"]=ast.unparse(last)
        if plot and main and spec["animation"] in ("bins","points","line") and main.func.attr in ("hist","scatter","plot"):
            scene["operation"]=ast.unparse(main)
        if last:
            if isinstance(last,ast.For):
                scene["expression"]=ast.unparse(last.body[-1])
                scene["line"]=last.body[-1].lineno
            else:
                scene["expression"]=ast.unparse(last.value if isinstance(last,ast.Assign) else last)[:90]
                scene["line"]=last.lineno
        passed=None
        if spec.get("test"):
            env={**globals(),**scope}
            base=np.array(spec["data"]["marks"])
            # Grade the requested operation as well as the numbers it produced.
            indexed_marks = any(isinstance(n,ast.Subscript) and isinstance(n.value,ast.Name)
                                and n.value.id=="marks" for n in nodes)
            loop_append = any(isinstance(n,ast.Call) and isinstance(n.func,ast.Attribute)
                              and n.func.attr=="append" for loop in nodes if isinstance(loop,ast.For)
                              for n in ast.walk(loop))
            env.update(np=np,base=base,calls=calls,loop_append=loop_append,indexed_marks=indexed_marks,
                       has_compare=any(isinstance(x,ast.Compare) for x in nodes),has_slice=any(isinstance(x,ast.Slice) for x in nodes))
            if spec["module"]=="pandas":
                import pandas as pd
                reference=pd.DataFrame({key:base[:,i].tolist() for i,key in enumerate(spec["data"]["subjects"])})
                reference.insert(0,"Student",spec["data"]["students"])
                env.update(pd=pd,reference=reference)
            if plot: env.update(fig=fig,ax=fig.axes[0])
            try:
                passed=bool(eval(spec["test"],env))
            except Exception:
                passed=False
        return json.dumps(dict(log=log(),scene=scene,passed=passed),allow_nan=False)
    except BaseException as e:
        trace=[f for f in traceback.extract_tb(e.__traceback__) if f.filename=="<editor>"]
        line=getattr(e,"lineno",None) or (trace[-1].lineno if trace else None)
        msg=getattr(e,"msg",None) or str(e)
        return json.dumps(dict(log=log(),error=(f"Line {line} · " if line else "")+type(e).__name__+": "+msg[:850]))
    finally:
        if plt is not None: plt.close("all")
