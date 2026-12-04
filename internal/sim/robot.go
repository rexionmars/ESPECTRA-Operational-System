package sim

import "math"

const deg = 180 / math.Pi

// planarIK resolve ombro/cotovelo para levar o centro do punho a (x, z),
// medidos a partir do ombro, com cotovelo para cima. O punho (J5) compensa
// para manter o eixo óptico horizontal, perpendicular ao plano da carcaça.
func planarIK(x, z float64) (j2, j3, j5 float64) {
	l2, l3 := geometry.L2, geometry.L3
	d := math.Hypot(x, z)
	maxR, minR := l2+l3-1, math.Abs(l2-l3)+1
	if d > maxR {
		x, z = x*maxR/d, z*maxR/d
	} else if d < minR {
		x, z = x*minR/d, z*minR/d
	}
	c := (x*x + z*z - l2*l2 - l3*l3) / (2 * l2 * l3)
	c = math.Max(-1, math.Min(1, c))
	q3 := -math.Acos(c)
	q2 := math.Atan2(z, x) - math.Atan2(l3*math.Sin(q3), l2+l3*math.Cos(q3))
	return q2 * deg, q3 * deg, -(q2 + q3) * deg
}

// regionZ é a altura (mm) do ponto de inspeção da região no referencial do piso.
func regionZ(frac float64) float64 {
	return geometry.RailZ - geometry.HookDrop - frac*geometry.CarcassLen
}

// poseFor devolve TCP e juntas para inspecionar uma fração da carcaça a uma
// distância de trabalho dada; lateral desloca o punho no eixo y.
func poseFor(frac, workDist, lateral float64) (tcp, joints [6]float64) {
	tx := geometry.CarcassX - workDist
	tz := regionZ(frac)
	wx := tx - geometry.Lw
	j2, j3, j5 := planarIK(wx, tz-geometry.ShoulderZ)
	j1 := math.Atan2(lateral, tx) * deg
	tcp = [6]float64{round1(tx), round1(lateral), round1(tz), 0, 0, round1(j1)}
	joints = [6]float64{round1(j1), round1(j2), round1(j3), 0, round1(j5), 0}
	return
}

func overviewPose() (tcp, joints [6]float64) {
	return poseFor(0.46, geometry.WorkDist+250, 0)
}

func lerpJoints(a, b [6]float64, t float64) [6]float64 {
	t = t * t * (3 - 2*t)
	var out [6]float64
	for i := range out {
		out[i] = round1(a[i] + (b[i]-a[i])*t)
	}
	return out
}

func round1(v float64) float64 { return math.Round(v*10) / 10 }
