---
layout: post
title: Part 1 of LoRa demodulator (FFT and Audio Spectrum Analyzer)
date: 2026-12-13
code: https://github.com/MaxZischka1/FastFourierTransformProject
math: true
description: A 1024-point R2SDF FFT in SystemVerilog, running as an audio spectrum analyzer on an Arty A7, and the math behind it, from Fourier's heat problem to Cooley-Tukey.
image: /posts/FFT-Part1/arty-a7-build.jpg
css: [heat-demo.css]
js: [heat-demo.js]
---

**Contents**

* TOC
{:toc}

## Current state

### Arty A7 (1024-point FFT)

![Arty A7 build with the MAX9814 mic, band-pass filter, Arty A7 FPGA board and 8x8 LED matrix labeled](arty-a7-build.jpg)

<video src="arty-a7-demo.mp4" poster="arty-a7-demo.jpg" controls playsinline preload="none"></video>

The FFT ported from the iCE40 to an Arty A7 and grown from 8 to 1024 points. Test
tones from 550 to 2260 Hz play one at a time, then sweep through all of them. The
bins are grouped into 8 log-spaced bands, one per LED column.

### iCE40 UP5K (8-point FFT)

![Breadboard with a MAX9814 mic amp, Sallen-Key low-pass filter, MCP3201 12-bit ADC, iCE40 UP5K FPGA, and 2N3904 common-cathode drivers](breadboard.jpg)

<video src="freq1.mp4" poster="freq1.jpg" controls playsinline preload="none"></video>

Working well when the tone is at the exact center of a bin.

<video src="freq2.mp4" poster="freq2.jpg" controls playsinline preload="none"></video>

When the tone isn't at the exact center of a bin, the energy spreads into the
neighboring bins.

### What's next

A full write-up of the hardware is coming soon. For now, check out the
[GitHub repo](https://github.com/MaxZischka1/FastFourierTransformProject) and my
[post on X](https://x.com/MaxZischka1/status/2121126179226927585), which show where the
project stands right now.

## Introduction and motivation

The motivation for this project really comes from two places: my failed high school
project trying to do something very similar, and my love for YouTube, specifically
3Blue1Brown.

My school had a very interesting course that introduced us to concepts way more complex
than our high school brains could fathom. One notable project was "the Joule Thief",
which took a deep dive into saturating transistors and Lenz's law, but we just accepted
"inductors hold energy" and built the circuits. One part of the course was independent
study projects: a three-month period where you would think of an interesting design and
then work to build it.

My grade 12 idea was an 8-bit audio equalizer I had thought of over the summer after
learning how bandpass filters work. I had so much energy for this project and spent lots
of nights working it out on a breadboard, but in the end I didn't consider that the
ground pins needed to be driven through transistors, and instead thought a 3-bit counter
could handle the ground current on its own. I was pissed and wanted revenge.

Fast forward a year and a half and I learned a ton about FPGAs, after my brother
introduced me to probably the best tutorial website in the world, HDLBits. I really liked
Verilog and what "writing hardware" was about, so I wanted to do a project.

Over the same period, just like a ton of others, I had gotten into 3Blue1Brown's videos.
My favourite series was actually his differential equations series, which spent 2 videos
just on Fourier analysis, though he was probably most famous at the time for his Fourier
transform video. I remember watching it and saying "huh, I don't get this, but the name
and visuals are sick". To be honest, it wasn't until I watched a couple of lectures by
Gilbert Strang that I got the general idea, and the one thing that stuck with me was
"orthogonality": that's what you are looking for. I'll talk more about my understanding
of the algorithm below. ENJOY!

## The Fast Fourier Transform (beyond the buzzword)

As mentioned above, the story of the Fourier transform starts with "baby face Fourier"
trying to solve a math problem describing how heat spreads through 1D, 2D and 3D
objects. Along the way he concluded that you could describe any initial heat, even a
discontinuous one, as a sum of sine and cosine functions, which made these very
difficult heat problems solvable.

The demo below shows heat flowing along a 1D rod, inspired by 3Blue1Brown's videos.
There are two things to take from it. First, any starting temperature can be built by
adding up sine waves. Second, the heat equation is linear: if \\(H\\) is "let heat flow
for a while", then \\(H(f + g) = H(f) + H(g)\\). That is what lets us let each wave decay
on its own and add the results back up, instead of solving for the whole shape at once.

Now let's understand why this works. There are two parts I want to explain: the argument
Fourier made in his 1822 work, trying to get at how someone like Fourier goes "you think
we could describe every function with sines and cosines?", and then how two
mathematicians in 1965 took this idea and added another piece of elegance.

<section class="fourier-demo wide" aria-labelledby="fourier-demo-title">
<h2 id="fourier-demo-title">Heat on a rod, one wave at a time</h2>
<div class="heat-controls">
<label>Starting heat <select id="heat-shape"><option value="block">Hot block in the middle</option><option value="tent">Tent</option><option value="ramp">Ramp</option></select></label>
<button id="heat-play" type="button">Play</button><button id="heat-reset" type="button">Reset</button>
<label>Waves added, N = <output id="heat-n-out">1</output><input id="heat-n" type="range" min="1" max="40" value="1"></label>
<label>Time, t = <output id="heat-t-out">0</output><input id="heat-t" type="range" min="0" max="1000" value="0"></label>
</div>
<div class="heat-layout">
<figure><figcaption>Temperature along the rod (ends held at 0)</figcaption><canvas id="heat-plot" role="img" aria-label="Sine waves add up to the starting temperature, then smooth out as heat flows"></canvas></figure>
<figure><figcaption>Size of each wave, |bₙ|·e<sup>−(nπ)²t</sup></figcaption><canvas id="heat-spectrum" role="img" aria-label="Bar chart of each wave's size; high-numbered waves shrink fastest as heat flows"></canvas></figure>
</div>
<div class="heat-readout">
<p class="heat-formula">u(x,t) = ∑<sub>n=1</sub><sup>N</sup> bₙ sin(nπx) e<sup>−(nπ)²t</sup>, &nbsp; bₙ = 2∫<sub>0</sub><sup>1</sup> f(x) sin(nπx) dx</p>
<p id="heat-status"></p>
<p class="heat-key"><span class="swatch" style="border-top:2px dashed #aebacb"></span>starting heat · <span class="swatch" style="background:#fff"></span>sum of waves · <span class="swatch" style="background:#61baff"></span>newest wave · <span class="swatch" style="background:#ffd166"></span>its bar · grey: before heat flowed</p>
</div>
</section>

### Fourier's heat problem (1807)

It's 1807 and we are working on the heat problem. To begin, imagine the temperature along
a metal rod at time zero as a function. I am a little dot on this function who is lucky
enough to start at a local maximum or minimum, and I need to find out what is about to
happen to me as time goes on. What attribute am I looking for?

Based on where I am standing, I know it's not my slope, because my slope is zero and I
know I am about to change. It's because my neighbours to the left and right are both a
little hotter than me: we are going to move toward equilibrium, so my temperature will
rise as time goes on. How fast depends on how much hotter my neighbours are than me,
which is exactly the curvature, the second derivative. Put that sentence into an
equation and you get the heat equation:

$$
\frac{\partial T}{\partial t} = \alpha \frac{\partial^2 T}{\partial x^2}
$$

Now let's solve it, and the best way to start is with a very easy example and see if we
can generalize. My easy example is \\(f(x) = x(x-1)^2\\) on the interval \\([0,1]\\). Its
second derivative is \\(f''(x) = 6x - 4\\). If we show the two functions side by side,
there is no way they are proportional by a constant. So if you were a normal person like
me, you would say the equation looks right but maybe doesn't work for a function like
this, and guess the math is just wrong. A keener person would next ask what function
would work.

Before answering that, shift your view to the boundaries. In this example the ends are at
\\((0,0)\\) and \\((1,0)\\), and you can think of each end as attached to a reservoir, so
any heat that flows there disappears and the ends stay at zero forever. Now we have two
constraints: a function whose second derivative is proportional to the function itself,
AND whose values at the ends satisfy \\(T(0,t) = T(L,t) = 0\\).

With these two hints, the keen person might think for a while and reach a trigonometric
function from the first constraint alone, \\(f(x) = C f''(x)\\), since both sine and cosine
satisfy it. The second constraint decides between them: \\(\cos(\pi x)\\) is 1 at
\\(x = 0\\), so it breaks the boundary condition, while \\(\sin(\pi x)\\) is 0 at both ends.
After these two constraints we are left with one kind of function, \\(\sin(n\pi x)\\).
Great, we found a function that agrees with our math. What good does that do?

### From one solution to every function

The third jump is the difference between a keen person and Fourier. We aren't going to
use Fourier's own connection between power series and Fourier series. Instead, I think
it's better framed with linear algebra. One key idea in linear algebra is expressing any
point as a combination of vectors: in a 2D plane you can write any point \\(P\\) as a
linear combination of two vectors, as long as they aren't zero or parallel.

Now imagine all the functions that could be temperatures along our rod. We hold two
properties: we have found a function that agrees with our math and our intuition, AND we
know heat flow is linear. The most important takeaway is that we REALLY like sine
functions. So what if we express a temperature function as a vector, with one entry for
the temperature \\(T(x_n)\\) at each point \\(x_n\\)? Each new point adds a new dimension:
the vector grows from \\([x_1]\\) to \\([x_1, x_2]\\) and on to \\([x_1, x_2, \dots, x_n]\\).

Now return to what we are trying to get: a bunch of sine functions. The property that
helps us here is the orthogonality of sine functions:

$$
\int_0^1 \sin(m\pi x)\,\sin(n\pi x)\,dx = 0 \quad \text{for } m \neq n
$$

So connect these ideas and stretch your imagination. Imagine each sine frequency as one
direction in this space, at right angles to all the others. The function we want to
express is a point in the infinite-dimensional space spanned by all of these orthogonal
directions, and each frequency we add brings us a bit closer to it. This is an
alternative way to think about how Joseph Fourier discovered the Fourier series. The next
section gets into how it is computed fast.

### The Cooley-Tukey FFT

Note: This section mostly summarizes the YouTube video linked below.
{: .aside}

When I first learned about the Cooley-Tukey radix-2 algorithm, I was a naive grade 12
student who had just learned about the Fourier transform. I thought: what's the big deal?
We take an integral and make it discrete, losing some accuracy, then take an
\\(O(n^2)\\) algorithm, apply divide and conquer, and get an \\(O(n \log n)\\) algorithm.
What's so famous about that? The genius of the algorithm lies in taking advantage of the
symmetry of the multiplying term, which is what allows divide and conquer in the first
place.

Once you see the symmetry, you can understand how someone could split the terms and
multiply at the same time, instead of splitting first and then multiplying. My
explanation closely follows [Reducible's video](https://www.youtube.com/watch?v=h7apO7q16V0),
which bridges polynomials and the multiplying term with a brilliant visual explanation.
I'm about to give the accelerated version, but I highly recommend watching that video.

To start, we won't discuss the FFT. For this whole section, just think of the algorithm
as a set of multipliers multiplying each sample, so it is \\(N\\) multiplications for
\\(N\\) samples. There is a great lead-up motivating the speed of polynomial
multiplication, but we will move on to a mystery 4th degree polynomial
\\(a_0 + a_1 x + a_2 x^2 + a_3 x^3 + a_4 x^4\\). Our goal is to find the 5 coefficients
that represent it. What is the most basic way to do this? For a 1st degree polynomial, I
would plug in two points and get the slope, so let's do the same here. We can sample 5
points \\(P(x_1)\\), \\(P(x_2)\\), \\(P(x_3)\\), \\(P(x_4)\\) and \\(P(x_5)\\), and from those
5 points form a system of 5 equations with 5 unknowns, which can be written as a matrix
equation:

$$
\begin{bmatrix}
1 & x_1 & x_1^2 & x_1^3 & x_1^4 \\
1 & x_2 & x_2^2 & x_2^3 & x_2^4 \\
1 & x_3 & x_3^2 & x_3^3 & x_3^4 \\
1 & x_4 & x_4^2 & x_4^3 & x_4^4 \\
1 & x_5 & x_5^2 & x_5^3 & x_5^4
\end{bmatrix}
\begin{bmatrix} a_0 \\ a_1 \\ a_2 \\ a_3 \\ a_4 \end{bmatrix}
=
\begin{bmatrix} P(x_1) \\ P(x_2) \\ P(x_3) \\ P(x_4) \\ P(x_5) \end{bmatrix}
$$

**Matrix for inputs \\(\{1, 2, -2, 3, -3\}\\)**

$$
\begin{bmatrix}
1 & 1 & 1 & 1 & 1 \\
1 & 2 & 4 & 8 & 16 \\
1 & -2 & 4 & -8 & 16 \\
1 & 3 & 9 & 27 & 81 \\
1 & -3 & 9 & -27 & 81
\end{bmatrix}
\begin{bmatrix} a_0 \\ a_1 \\ a_2 \\ a_3 \\ a_4 \end{bmatrix}
=
\begin{bmatrix} 2 \\ 17 \\ 17 \\ 82 \\ 82 \end{bmatrix}
$$

**Even outputs**

$$
\begin{bmatrix}
1 & 4 & 16 \\
1 & 9 & 81
\end{bmatrix}
\begin{bmatrix} a_0 \\ a_2 \\ a_4 \end{bmatrix}
=
\begin{bmatrix} 17 \\ 82 \end{bmatrix}
$$

**Odd outputs**

$$
\begin{bmatrix}
2 & 8 \\
3 & 27
\end{bmatrix}
\begin{bmatrix} a_1 \\ a_3 \end{bmatrix}
=
\begin{bmatrix} 0 \\ 0 \end{bmatrix}
$$

How the FFT gets this down to \\(O(n \log n)\\) is coming in the next part of this
write-up.
