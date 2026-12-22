---
layout: post
title: Part 1 of LoRa demodulator (FFT and Audio Spectrum Analyzer)
date: 2026-12-21
code: https://github.com/MaxZischka1/AudioEqualizer
math: true
description: A 1024-point R2SDF FFT in SystemVerilog, running as an audio spectrum analyzer on an Arty A7, and a little bit about the math behind it, from Fourier's heat problem to Cooley-Tukey.
image: /posts/FFT-Part1/arty-a7-build.jpg
css: [heat-demo.css, fft-demo.css, split-demo.css]
js: [heat-demo.js, fft-demo.js, split-demo.js]
---

**Contents**

* TOC
{:toc}

## Current state

### Arty A7 (1024-point FFT)
{: .no_toc}

**WORKING DESIGN**

<video src="arty-a7-song.mp4" poster="arty-a7-song.jpg" controls playsinline preload="none"></video>

"Please Come Home For Christmas" on the LED matrix.

<video src="arty-a7-sweep.mp4" poster="arty-a7-sweep.jpg" controls playsinline preload="none"></video>

Frequency test, sweeping from 235 Hz to 3020 Hz. Warning: high pitch.

![Arty A7 build with the MAX9814 mic, band-pass filter, Arty A7 FPGA board and 8x8 LED matrix labeled](arty-a7-build.jpg)

The FFT ported from the iCE40 to an Arty A7 and grown from 8 to 1024 points.

### iCE40 UP5K (8-point FFT)
{: .no_toc}

![Breadboard with a MAX9814 mic amp, Sallen-Key low-pass filter, MCP3201 12-bit ADC, iCE40 UP5K FPGA, and 2N3904 common-cathode drivers](breadboard.jpg)

<video src="freq1.mp4" poster="freq1.jpg" controls playsinline preload="none"></video>

Working well when the tone is at the exact center of a bin. When Led Driver block is tuned to the right sensitivity.

<video src="freq2.mp4" poster="freq2.jpg" controls playsinline preload="none"></video>

When the tone isn't at the exact center of a bin, the energy spreads into the
neighboring bins. Exact trait of a non periodic rectangular window.

### What's next
{: .no_toc}

A full write-up of the hardware is coming soon, right now it is half done and only shows the bullets. For now, check out the
[GitHub repo](https://github.com/MaxZischka1/AudioEqualizer) and my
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

## Architecture(Choice and adjustements along the way)

This first section is going to go through my decision starting at a double buffering architecture then moving to the R2SDF
talking about the challenges each of them held. The three things to keep in mind with any "best" architecutre is latency, throughput and area, even for an application like a FFT where discovering a new architecture would be novel, there is a 
complex task in deciding the architecture before planning everything else and it was one of my biggest mistakes yet. 

When I first wanted to put the algorithm into an FPGA I did some research and found on that work, that was genuienly all I did.
I read into it and then said okay I will try and just from the achitecture make the RTL and some really shitty testbenches and
go from there, looking back and something to deeply consider is if you are having to pick from a choice of architectures, although I am sure Claude would be exceptional at this, you have to think a lot about context. What is my I/O? How scalable is this? Most importantly; based on my limited resources of electronics which is best. The first design I tried was what I called the ping pong architecture, shown in the figure below. The architecture is shown below but the main idea is creating two memory points which flip between being read from and written to. What does this architecture entail. Well a lot of things actually, its need to take two clock cycle per read and write(i.e. terrible memory bandwidth) and pulls individual even and odd pairs which adds confusing for how to map every stage with the memory controller and coordinate it between stages and is simply just slow. Its one main positive is needing DSP block pair for the entire operation no matter how you scale but think about that amount of optimization in throughput and latency you give up for one part of area optimization. Most of all this isn't an FPGA design really, its taking overhead away from what a computer can easily do, which I hated being the endgoal architecture. By this point I had written about half the RTL and had left for tree planting where I got up to a lot of reading and youtube watching. By the end of the trip I had realized how much better I could be doing everything from testbenches to tooling and even architecture. I had seen another individual who had done the full audio equalizier on the FPGA and used the single delay feedback architecture. This architecture is a streaming optimized architecture for this algorithm. It writes out each stage of the FFT hold the even sampling in a log_2(stageNumber) of shift register before presenting both the even and odd sample at the DSP pair. This algorithm implemented was a decimation in frequency not decimation in time algorithm. The best way to think of the difference is from a DSA class where DIT uses a divide and conquer algorithm, spliting and then apply combinations and recombination while the DIF can be thought of as divide,conquer then merge, basically as you are dividing apply the operation of multiplying the pair.
## Tesbench Writing(Verilator using UVM style for high level and CocoTB)
 
## Wrapper Architecture and Hardware(Audio input, Led Driver)

## Debugging (Yosys bug found)

## Math behind Fourier Transform and Fast Fourier Transform (lots of rambling)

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
{: .no_toc}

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
second derivative is \\(f^{\prime\prime}(x) = 6x - 4\\). If we show the two functions side by side,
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
function from the first constraint alone, \\(f(x) = C f^{\prime\prime}(x)\\), since both sine and cosine
satisfy it. The second constraint decides between them: \\(\cos(\pi x)\\) is 1 at
\\(x = 0\\), so it breaks the boundary condition, while \\(\sin(\pi x)\\) is 0 at both ends.
After these two constraints we are left with one kind of function, \\(\sin(n\pi x)\\).
Great, we found a function that agrees with our math. What good does that do?

### From one solution to every function
{: .no_toc}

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
{: .no_toc}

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

Now, to solve this matrix we can use some fancy techniques to bring the computational
complexity down to \\(O(n^2)\\), but that is as good as it gets. How can we make this more
efficient? To go back to our example, take the polynomial \\(P(x) = 1 + x^4\\). If we plot this
function and think about our goal of needing 5 inputs, we can notice that getting the
function's output at \\(x = 2\\) also gives us the output at \\(x = -2\\), taking advantage of
symmetry. This means we can pick 5 inputs, say \\(\{1, 2, -2, 3, -3\}\\), and get the outputs
\\(\{2, 17, 17, 82, 82\}\\), and all of a sudden the points come in pairs that we can combine to
get our resulting coefficients. For our example above, we take the matrix of this 4th degree
polynomial:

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

As we can see from the matrix, the overlap of even and odd values is clear. The even
coefficients are identical and the odd ones are just sign flips. Now if we manipulate
these matrices, we can take the rows with inputs \\(2\\) and \\(-2\\) and add them together,
for reasons that will be obvious in a moment. This gives \\(2E(2)\\), where
\\(E(x) = a_0 + a_2x^2 + a_4x^4\\) is the even part. We can also subtract them to get
\\(2 \cdot 2 \cdot O(2)\\), where \\(O(x) = a_1 + a_3x^2\\) is the odd part, so we divide by 4
to get \\(O(2)\\).

$$
\begin{aligned}
\text{row}(2) + \text{row}(-2):&\quad 2a_0 + 8a_2 + 32a_4 = 34 &&\Rightarrow\quad a_0 + 4a_2 + 16a_4 = 17 \\
\text{row}(2) - \text{row}(-2):&\quad 4a_1 + 16a_3 = 0 &&\Rightarrow\quad a_1 + 4a_3 = 0
\end{aligned}
$$

And then again with inputs \\(3\\) and \\(-3\\), but this time we divide by 6 for the odd
part.

$$
\begin{aligned}
\text{row}(3) + \text{row}(-3):&\quad 2a_0 + 18a_2 + 162a_4 = 164 &&\Rightarrow\quad a_0 + 9a_2 + 81a_4 = 82 \\
\text{row}(3) - \text{row}(-3):&\quad 6a_1 + 54a_3 = 0 &&\Rightarrow\quad a_1 + 9a_3 = 0
\end{aligned}
$$

From the subtraction operations we see two equations with only \\(a_1\\) and \\(a_3\\)
coefficients, so we can form a system of two equations and two unknowns:

$$
\begin{bmatrix} 1 & 4 \\ 1 & 9 \end{bmatrix}
\begin{bmatrix} a_1 \\ a_3 \end{bmatrix}
=
\begin{bmatrix} 0 \\ 0 \end{bmatrix}
\quad\Rightarrow\quad a_1 = a_3 = 0
$$

Knowing the odd coefficients \\(a_1\\) and \\(a_3\\) map to zero, we can take the equation from
the \\(x = 1\\) input, which reduces to \\(a_0 + a_2 + a_4 = 2\\), along with the two
equations having only even coefficients, and get a system of three equations and three
unknowns:

$$
\begin{bmatrix}
1 & 1 & 1 \\
1 & 4 & 16 \\
1 & 9 & 81
\end{bmatrix}
\begin{bmatrix} a_0 \\ a_2 \\ a_4 \end{bmatrix}
=
\begin{bmatrix} 2 \\ 17 \\ 82 \end{bmatrix}
\quad\Rightarrow\quad a_0 = 1,\; a_2 = 0,\; a_4 = 1
$$

which is exactly \\(P(x) = 1 + x^4\\).

So let's step back and understand what we did. We had some polynomial
\\(P(x) = a_0 + a_1x + a_2x^2 + a_3x^3 + a_4x^4\\) and wanted to find its coefficients. From
seeing the matrix we took our inputs and saw that adding gives \\(P(x) + P(-x) = 2E(x)\\), and
subtracting gives \\(P(x) - P(-x) = 2xO(x)\\), where \\(E\\) and \\(O\\) are built from the even and
odd coefficients of the polynomial. Now with a little bit of inferring we can say

$$
P(x) = (a_0 + a_2x^2 + a_4x^4) + x(a_1 + a_3x^2) = E(x) + xO(x)
$$

This maps directly to what our matrix was showing, and it agrees with the signs in the
\\(P(x) - P(-x)\\) equation from before. From these formulas we divided the problem into its
respective coefficients and solved a \\(2\times 2\\) and a \\(3\times 3\\) matrix instead of a
\\(5\times 5\\).

Now why were we able to do this? We took advantage of \\(x\\) and \\(-x\\) reusing the same even
terms and only flipping the sign of the odd terms, so we could apply
\\(E(x_i) + x_iO(x_i)\\) and \\(E(x_i) - x_iO(x_i)\\), cleanly separate even and odd, and finally
solve an easier problem. This works for one division, but how can we keep dividing and make
our problem easier each time? \\(E\\) and \\(O\\) are really polynomials in \\(x^2\\), and squares
are all positive, so they no longer come in \\(\pm\\) pairs. Well, the beauty of the FFT, I think,
is in this intersection: the overlap of the complex exponential \\(e^{j\theta}\\) and the ideal
symmetry for our case. Let \\(\omega_N = e^{-j2\pi/N}\\), the \\(N\\) points evenly spaced around
the unit circle. They have the two properties we need:

$$
\omega_N^{\,k+N/2} = -\omega_N^{\,k}
\qquad\text{and}\qquad
\left(\omega_N^{\,k}\right)^2 = \omega_{N/2}^{\,k}
$$

The first says every input still has its \\(-x\\) partner, and the second says that squaring
your \\(N\\) inputs always maps them onto only \\(N/2\\) distinct points, so the smaller problems
have the same structure and we can keep dividing.

<figure class="roots" id="roots-demo"><noscript>Interactive demo: turn on JavaScript to square the roots of unity.</noscript></figure>

With all of this previous knowledge we can now write out the divide-and-conquer algorithm,
starting with the DFT. The DFT is just our polynomial evaluated at the roots of unity, with the samples \\(x[n]\\) as the
coefficients:

$$
X[k] = \sum_{n=0}^{N-1} x[n]\,\omega_N^{\,nk}
$$

Splitting into even and odd samples, and using \\(\omega_N^{\,2mk} = \omega_{N/2}^{\,mk}\\):

$$
\begin{aligned}
X[k] &= \sum_{m=0}^{N/2-1} x[2m]\,\omega_{N/2}^{\,mk}
      \;+\; \omega_N^{\,k} \sum_{m=0}^{N/2-1} x[2m+1]\,\omega_{N/2}^{\,mk} \\
     &= E[k] + \omega_N^{\,k}\,O[k]
\end{aligned}
$$

where \\(E[k]\\) and \\(O[k]\\) are each a DFT of size \\(N/2\\). Because \\(E\\) and \\(O\\)
repeat every \\(N/2\\) and \\(\omega_N^{\,k+N/2} = -\omega_N^{\,k}\\), the second half of the
outputs comes for free:

$$
\begin{aligned}
X[k] &= E[k] + \omega_N^{\,k}\,O[k] \\
X[k + N/2] &= E[k] - \omega_N^{\,k}\,O[k], \qquad k = 0, \dots, N/2 - 1
\end{aligned}
$$

This is the same \\(E(x_i) \pm x_iO(x_i)\\) pairing as before, with \\(x_i = \omega_N^{\,k}\\).

<figure class="cut" id="cut-demo"><noscript>Interactive demo: turn on JavaScript to split the problem level by level.</noscript></figure>

### Why it is \\(O(n \log n)\\)
{: .no_toc}

So where does the \\(O(n \log n)\\) come from? Let \\(T(N)\\) be the work for \\(N\\) samples. We
split into two DFTs of half the size, which costs \\(2T(N/2)\\), and then combining them takes
\\(N/2\\) pairs of \\(E \pm \omega O\\), which is about \\(N\\) work:

$$
T(N) = 2\,T(N/2) + N \quad\Rightarrow\quad T(N) = N \log_2 N
$$

Each level does \\(N\\) work and halves the problem size, so there are \\(\log_2 N\\) levels and
the total is \\(O(N \log N)\\). The splitting demo above shows this happening: every time we
split, the part we still do directly drops to \\(N^2 / 2^k\\) and we pay for one more level of
combining, which is \\(N\\). For the 1024-point FFT I built on the Arty A7, that is
\\(1024^2 = 1{,}048{,}576\\) multiplications done directly versus
\\(1024 \cdot 10 = 10{,}240\\) with the FFT, about 100 times fewer.

This has little to do with the architecture explained in this posting, but it is a great
motivation behind the architecture decisions that are about to be made.
